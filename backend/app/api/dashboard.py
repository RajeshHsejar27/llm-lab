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

    # Active providers (user has a valid key)
    active_providers = await db.scalar(
        select(func.count()).select_from(ApiKey)
        .where(ApiKey.user_id == current_user.id, ApiKey.is_valid == True)  # noqa: E712
    ) or 0

    # Total configured providers
    total_providers = await db.scalar(
        select(func.count()).select_from(ApiKey)
        .where(ApiKey.user_id == current_user.id)
    ) or 0

    # Total models
    total_models = await db.scalar(
        select(func.count()).select_from(LlmModel).where(LlmModel.is_active == True)  # noqa: E712
    ) or 0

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
        "cost_today_usd": float(cost_today),
        "cost_yesterday_usd": float(cost_yesterday),
    }
