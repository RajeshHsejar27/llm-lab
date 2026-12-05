from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.session import Message, Session
from ..models.trace import Trace, Rating
from ..schemas.trace import TraceOut, TraceSummary, RatingCreate

router = APIRouter(prefix="/traces", tags=["traces"])


@router.get("", response_model=list[TraceOut])
async def list_traces(
    hours: int | None = Query(None, ge=1, le=168),
    limit: int = Query(50, le=200),
    offset: int = Query(0),
    model_id: str | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(Trace)
        .where(Trace.user_id == current_user.id)
        .order_by(Trace.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    if hours:
        query = query.where(Trace.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours))
    if model_id:
        query = query.where(Trace.model_id == model_id)

    result = await db.execute(query)
    return result.scalars().all()


@router.get("/summary", response_model=TraceSummary)
async def trace_summary(
    hours: int | None = Query(None, ge=1, le=168),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(
            func.count().label("total"),
            func.avg(Trace.latency_ms).label("avg_latency"),
            func.sum(Trace.input_tokens).label("input_tokens"),
            func.sum(Trace.output_tokens).label("output_tokens"),
            func.sum(Trace.cost_usd).label("total_cost"),
        ).where(Trace.user_id == current_user.id, *([Trace.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours)] if hours else []))
    )
    row = result.one()
    return TraceSummary(
        total_requests=row.total or 0,
        avg_latency_ms=float(row.avg_latency or 0),
        total_input_tokens=row.input_tokens or 0,
        total_output_tokens=row.output_tokens or 0,
        total_cost_usd=float(row.total_cost or 0),
    )


@router.get("/timeseries")
async def trace_timeseries(
    hours: int = Query(24, ge=1, le=168),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Hourly bucketed latency, tokens, and cost for charts."""
    since = datetime.now(timezone.utc) - timedelta(hours=hours)

    result = await db.execute(
        select(
            func.date_trunc("hour", Trace.created_at).label("bucket"),
            func.avg(Trace.latency_ms).label("avg_latency"),
            func.sum(Trace.input_tokens + Trace.output_tokens).label("tokens"),
            func.sum(Trace.cost_usd).label("cost"),
            func.count().label("requests"),
        )
        .where(Trace.user_id == current_user.id, Trace.created_at >= since)
        .group_by("bucket")
        .order_by("bucket")
    )
    rows = result.all()
    return [
        {
            "time": row.bucket.strftime("%m-%d %H:%M" if hours > 24 else "%H:%M") if row.bucket else "",
            "latency": round(float(row.avg_latency or 0)),
            "tokens": int(row.tokens or 0),
            "cost": float(row.cost or 0),
            "requests": int(row.requests or 0),
        }
        for row in rows
    ]


@router.post("/ratings", status_code=201)
async def create_rating(
    req: RatingCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    message = await db.scalar(select(Message).join(Session).where(
        Message.id == req.message_id, Message.role == "assistant", Session.user_id == current_user.id
    ).with_for_update())
    if message is None:
        raise HTTPException(404, "Assistant message not found")
    rating = await db.scalar(select(Rating).where(Rating.message_id == message.id,
        Rating.user_id == current_user.id).order_by(Rating.id.desc()).limit(1))
    if rating:
        rating.score, rating.tags, rating.notes = req.score, req.tags, req.notes
        await db.commit()
        return {"message": "Rating updated"}
    rating = Rating(
        message_id=req.message_id,
        user_id=current_user.id,
        score=req.score,
        tags=req.tags,
        notes=req.notes,
    )
    db.add(rating)
    await db.commit()
    return {"message": "Rating saved"}
