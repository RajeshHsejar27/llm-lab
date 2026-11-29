from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.prompt import Prompt

router = APIRouter(prefix="/prompts", tags=["prompts"])


class PromptCreate(BaseModel):
    title: str
    category: str = "Other"
    body: str
    tags: list[str] = []


class PromptUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    body: Optional[str] = None
    tags: Optional[list[str]] = None


class PromptOut(BaseModel):
    id: int
    title: str
    category: str
    body: str
    tags: list[str]
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("", response_model=list[PromptOut])
async def list_prompts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Prompt).where(Prompt.user_id == current_user.id).order_by(Prompt.created_at.desc())
    )
    return result.scalars().all()


@router.post("", response_model=PromptOut, status_code=201)
async def create_prompt(
    req: PromptCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    prompt = Prompt(
        user_id=current_user.id,
        title=req.title,
        category=req.category,
        body=req.body,
        tags=req.tags,
    )
    db.add(prompt)
    await db.commit()
    await db.refresh(prompt)
    return prompt


@router.patch("/{prompt_id}", response_model=PromptOut)
async def update_prompt(
    prompt_id: int,
    req: PromptUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)
    )
    prompt = result.scalar_one_or_none()
    if not prompt:
        raise HTTPException(status_code=404, detail="Prompt not found")

    if req.title is not None:
        prompt.title = req.title
    if req.category is not None:
        prompt.category = req.category
    if req.body is not None:
        prompt.body = req.body
    if req.tags is not None:
        prompt.tags = req.tags
    prompt.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(prompt)
    return prompt


@router.delete("/{prompt_id}", status_code=204)
async def delete_prompt(
    prompt_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)
    )
    prompt = result.scalar_one_or_none()
    if not prompt:
        raise HTTPException(status_code=404, detail="Prompt not found")
    await db.delete(prompt)
    await db.commit()
