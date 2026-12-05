"""
Dashboard stats endpoint — real-time summary for the home page.
"""
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.provider import Provider
from ..models.api_key import ApiKey
from ..models.llm_model import LlmModel
from ..models.session import Session, Message
from ..models.trace import Trace

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats")
async def dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    from .providers import list_providers
    providers = await list_providers(current_user, db)
    active_providers = sum(p.is_valid for p in providers)
    total_providers = sum(p.is_configured for p in providers)
    total_models = sum(p.model_count for p in providers if p.is_valid)

    # Sessions today
    sessions_today = await db.scalar(
        select(func.count()).select_from(Session)
        .where(Session.user_id == current_user.id, Session.created_at >= today_start)
    ) or 0

    # Total sessions
    total_sessions = await db.scalar(
        select(func.count()).select_from(Session)
        .where(Session.user_id == current_user.id)
    ) or 0

    # Cost today
    cost_today = await db.scalar(
        select(func.sum(Trace.cost_usd))
        .where(Trace.user_id == current_user.id, Trace.created_at >= today_start)
    ) or 0.0

    cost_month = await db.scalar(
        select(func.sum(Trace.cost_usd)).where(Trace.user_id == current_user.id, Trace.created_at >= today_start.replace(day=1))
    ) or 0.0

    # Cost yesterday (for trend)
    yesterday_start = today_start - timedelta(days=1)
    cost_yesterday = await db.scalar(
        select(func.sum(Trace.cost_usd))
        .where(
            Trace.user_id == current_user.id,
            Trace.created_at >= yesterday_start,
            Trace.created_at < today_start,
        )
    ) or 0.0

    return {
        "active_providers": active_providers,
        "total_providers": total_providers,
        "total_models": total_models,
        "sessions_today": sessions_today,
        "total_sessions": total_sessions,
        "cost_month_usd": float(cost_month),
        "cost_today_usd": float(cost_today),
        "cost_yesterday_usd": float(cost_yesterday),
    }


@router.get("/runtime")
async def runtime_stats(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    from ..core.config import get_settings
    from ..models.rag import Document, KnowledgeBase
    from ..models.fine_tune_job import FineTuneJob
    settings = get_settings()
    doc_count, doc_bytes = (await db.execute(select(func.count(Document.id), func.sum(Document.size_bytes))
        .join(KnowledgeBase).where(KnowledgeBase.user_id == current_user.id))).one()
    result = {"documents": doc_count, "document_bytes": doc_bytes or 0,
              "langfuse_configured": bool(settings.langfuse_public_key and settings.langfuse_secret_key),
              "langfuse_host": settings.langfuse_host, "email_configured": bool(settings.smtp_host and settings.smtp_sender)}
    for label, model in [("jobs", FineTuneJob), ("sessions", Session), ("traces", Trace)]:
        result[label] = await db.scalar(select(func.count(model.id)).where(model.user_id == current_user.id))
    return result
