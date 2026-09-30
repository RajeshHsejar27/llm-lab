from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.session import Session, Message
from ..schemas.session import SessionCreate, SessionUpdate, SessionOut, SessionDetailOut, MessageOut

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.get("", response_model=list[SessionOut])
async def list_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Session).where(Session.user_id == current_user.id).order_by(Session.updated_at.desc())
    )
    sessions = result.scalars().all()
    out = []
    for s in sessions:
        mc = await db.scalar(select(func.count()).where(Message.session_id == s.id))
        so = SessionOut.model_validate(s)
        so.message_count = mc or 0
        out.append(so)
    return out


@router.post("", response_model=SessionOut, status_code=201)
async def create_session(
    req: SessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = Session(user_id=current_user.id, name=req.name, model_ids=req.model_ids)
    db.add(session)
    await db.commit()
    await db.refresh(session)
    so = SessionOut.model_validate(session)
    so.message_count = 0
    return so


@router.get("/{session_id}", response_model=SessionDetailOut)
async def get_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == current_user.id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    msg_result = await db.execute(
        select(Message).where(Message.session_id == session_id).order_by(Message.created_at)
    )
    messages = msg_result.scalars().all()
    so = SessionDetailOut.model_validate(session)
    so.message_count = len(messages)
    so.messages = [MessageOut.model_validate(m) for m in messages]
    return so


@router.patch("/{session_id}", response_model=SessionOut)
async def update_session(
    session_id: int,
    req: SessionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == current_user.id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if req.name is not None:
        session.name = req.name
    if req.notes is not None:
        session.notes = req.notes
    if req.model_ids is not None:
        session.model_ids = req.model_ids

    await db.commit()
    await db.refresh(session)
    mc = await db.scalar(select(func.count()).where(Message.session_id == session_id))
    so = SessionOut.model_validate(session)
    so.message_count = mc or 0
    return so


@router.delete("/{session_id}", status_code=204)
async def delete_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == current_user.id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.delete(session)
    await db.commit()
