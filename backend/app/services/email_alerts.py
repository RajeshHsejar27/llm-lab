"""Deliver account alerts after a change in a monitored condition."""
import asyncio
import logging
import smtplib
import ssl
from datetime import datetime, timezone
from email.message import EmailMessage
from sqlalchemy import select, func
from ..core.config import get_settings
from ..core.database import AsyncSessionLocal
from ..models.user import AlertCheckpoint, NotificationPreferences
from ..models.fine_tune_job import FineTuneJob
from ..models.api_key import ApiKey
from ..models.llm_model import LlmModel
from ..models.trace import Trace

log = logging.getLogger(__name__)


def send_email(address, text):
    cfg = get_settings()
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = cfg.smtp_sender, address, "LLM Lab account alert"
    message.set_content(text)
    with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=15) as smtp:
        if cfg.smtp_starttls:
            smtp.starttls(context=ssl.create_default_context())
        if cfg.smtp_username:
            smtp.login(cfg.smtp_username, cfg.smtp_password)
        smtp.send_message(message)


async def check_account(db, prefs):
    data = prefs.preferences
    if not data.get("emailEnabled") or not data.get("email"):
        return
    uid = prefs.user_id
    now = datetime.now(timezone.utc)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    conditions = {}
    for period, start, limit in [("day",today,data.get("dailyBudget",10)),("month",today.replace(day=1),data.get("monthlyBudget",200))]:
        cost = await db.scalar(select(func.sum(Trace.cost_usd)).where(Trace.user_id==uid,Trace.created_at>=start)) or 0
        for fraction, event in [(0.8,"budgetWarn"),(1,"budgetExceeded")]:
            if cost >= fraction * limit:
                conditions[f"{event}/{period}/{start.date()}"] = (event, f"Your {period} spend reached ${cost:.2f} of a ${limit:.2f} budget.")
    for job in (await db.scalars(select(FineTuneJob).where(FineTuneJob.user_id==uid,
            FineTuneJob.status.in_(["completed","failed"])).order_by(FineTuneJob.id.desc()).limit(100))).all():
        conditions[f"job/{job.id}"] = ("fineTuneComplete", f"Training job {job.id} ({job.name}) {job.status}.")
    keys = (await db.scalars(select(ApiKey).where(ApiKey.user_id==uid))).all()
    for key in keys:
        if not key.is_valid and key.last_validated_at:
            conditions[f"key/{key.id}/{key.last_validated_at.isoformat()}"] = ("providerError","Provider credential validation failed.")
    connected = [k.provider_id for k in keys if k.is_valid]
    models = (await db.execute(select(LlmModel.id,LlmModel.display_name).where(LlmModel.provider_id.in_(connected),LlmModel.is_active.is_(True)))).all()
    for mid,name in models:
        conditions[f"model/{mid}"] = ("newModel", f"Model available on a connected provider: {name}")
    previous = await db.get(AlertCheckpoint, uid)
    if previous:
        seen = set(previous.seen)
        lines = [text for key,(event,text) in conditions.items() if key not in seen and data["events"].get(event)]
        if lines:
            await asyncio.to_thread(send_email,data["email"],"\n".join(lines))
        previous.seen = list(conditions)
    else:
        db.add(AlertCheckpoint(user_id=uid,seen=list(conditions)))
    await db.commit()


async def monitor():
    while True:
        try:
            async with AsyncSessionLocal() as db:
                ids = (await db.scalars(select(NotificationPreferences.user_id))).all()
            for uid in ids:
                try:
                    async with AsyncSessionLocal() as db:
                        prefs = await db.scalar(select(NotificationPreferences).where(NotificationPreferences.user_id==uid).with_for_update(skip_locked=True))
                        if prefs: await check_account(db,prefs)
                except Exception:
                    log.exception("Account alert delivery failed")
        except Exception:
            log.exception("Email monitor could not read preferences")
        await asyncio.sleep(60)
