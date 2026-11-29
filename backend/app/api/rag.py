import asyncio
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.rag import KnowledgeBase, Document

router = APIRouter(prefix="/rag", tags=["rag"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class KnowledgeBaseCreate(BaseModel):
    name: str
    description: Optional[str] = None
    embedding_model: str = "text-embedding-3-small"


class KnowledgeBaseOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    embedding_model: str
    document_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    id: int
    filename: str
    size_bytes: int
    status: str
    chunk_count: Optional[int]
    error_message: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── Knowledge Base routes ────────────────────────────────────────────────────

@router.get("/knowledge-bases", response_model=list[KnowledgeBaseOut])
async def list_knowledge_bases(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(KnowledgeBase)
        .where(KnowledgeBase.user_id == current_user.id)
        .order_by(KnowledgeBase.created_at.desc())
    )
    kbs = result.scalars().all()
    out = []
    for kb in kbs:
        count = await db.scalar(select(func.count()).where(Document.kb_id == kb.id))
        kb_out = KnowledgeBaseOut.model_validate(kb)
        kb_out.document_count = count or 0
        out.append(kb_out)
    return out


@router.post("/knowledge-bases", response_model=KnowledgeBaseOut, status_code=201)
async def create_knowledge_base(
    req: KnowledgeBaseCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    kb = KnowledgeBase(
        user_id=current_user.id,
        name=req.name,
        description=req.description,
        embedding_model=req.embedding_model,
    )
    db.add(kb)
    await db.commit()
    await db.refresh(kb)
    kb_out = KnowledgeBaseOut.model_validate(kb)
    kb_out.document_count = 0
    return kb_out


@router.delete("/knowledge-bases/{kb_id}", status_code=204)
async def delete_knowledge_base(
    kb_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == kb_id, KnowledgeBase.user_id == current_user.id)
    )
    kb = result.scalar_one_or_none()
    if not kb:
        raise HTTPException(status_code=404, detail="Knowledge base not found")
    await db.delete(kb)
    await db.commit()


# ─── Document routes ──────────────────────────────────────────────────────────

@router.get("/knowledge-bases/{kb_id}/documents", response_model=list[DocumentOut])
async def list_documents(
    kb_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify ownership
    kb_result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == kb_id, KnowledgeBase.user_id == current_user.id)
    )
    if not kb_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Knowledge base not found")

    result = await db.execute(
        select(Document).where(Document.kb_id == kb_id).order_by(Document.created_at.desc())
    )
    return result.scalars().all()


@router.post("/knowledge-bases/{kb_id}/documents", response_model=DocumentOut, status_code=201)
async def upload_document(
    kb_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify ownership
    kb_result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == kb_id, KnowledgeBase.user_id == current_user.id)
    )
    if not kb_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Knowledge base not found")

    content = await file.read()
    size_bytes = len(content)

    doc = Document(
        kb_id=kb_id,
        filename=file.filename or "upload",
        size_bytes=size_bytes,
        status="processing",
        chunk_count=None,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    # Simulate async processing — in production this would be a Celery task
    async def _process(doc_id: int) -> None:
        await asyncio.sleep(2)
        async with db.__class__(db.get_bind()) as session:  # type: ignore[attr-defined]
            res = await session.execute(select(Document).where(Document.id == doc_id))
            d = res.scalar_one_or_none()
            if d:
                d.status = "ready"
                d.chunk_count = max(1, size_bytes // 512)
                await session.commit()

    asyncio.create_task(_process(doc.id))

    return doc


@router.delete("/knowledge-bases/{kb_id}/documents/{doc_id}", status_code=204)
async def delete_document(
    kb_id: int,
    doc_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify KB ownership
    kb_result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == kb_id, KnowledgeBase.user_id == current_user.id)
    )
    if not kb_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Knowledge base not found")

    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.kb_id == kb_id)
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    await db.delete(doc)
    await db.commit()
