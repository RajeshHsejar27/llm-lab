import asyncio
import io
import re
from pathlib import Path
from docx import Document as WordDocument
from pypdf import PdfReader
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete
from ..services.embeddings import vectors
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.rag import KnowledgeBase, Document, DocumentChunk, ChunkEmbedding

router = APIRouter(prefix="/rag", tags=["rag"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class KnowledgeBaseCreate(BaseModel):
    name: str
    description: Optional[str] = None
    embedding_model: str = "keyword"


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
    if not req.name.strip(): raise HTTPException(422, "Enter a knowledge base name")
    if req.embedding_model != "keyword":
        if not req.embedding_model.startswith("ollama:"): raise HTTPException(422, "Select an installed embedding model")
        await vectors(current_user, db, req.embedding_model[7:], ["check"])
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
    chunk_size: int = Form(512, ge=256, le=2048),
    overlap: int = Form(64, ge=0, le=256),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify ownership
    kb = await db.scalar(select(KnowledgeBase).where(KnowledgeBase.id == kb_id, KnowledgeBase.user_id == current_user.id).with_for_update())
    if not kb: raise HTTPException(404, "Knowledge base not found")

    if overlap >= chunk_size:
        raise HTTPException(422, "Overlap must be smaller than chunk size")
    content = await file.read(50 * 1024 * 1024 + 1)
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(413, "Maximum upload size is 50 MB")
    filename = file.filename or "upload"
    suffix = Path(filename).suffix.lower()
    if suffix not in {".txt", ".md", ".pdf", ".docx"}:
        raise HTTPException(415, "Unsupported document format")

    def extract():
        if suffix == ".pdf":
            return [(i, page.extract_text() or "") for i, page in enumerate(PdfReader(io.BytesIO(content)).pages, 1)]
        if suffix == ".docx":
            return [(None, "\n".join(p.text for p in WordDocument(io.BytesIO(content)).paragraphs))]
        return [(None, content.decode("utf-8-sig"))]

    try:
        pages = await asyncio.to_thread(extract)
    except Exception as error:
        raise HTTPException(422, "Could not read document text") from error
    chunks = []
    for page, text in pages:
        words = text.replace("\x00", "").split()
        for start in range(0, len(words), chunk_size - overlap):
            chunks.append(DocumentChunk(page=page, text=" ".join(words[start:start + chunk_size])))
            if start + chunk_size >= len(words):
                break
    if not chunks:
        raise HTTPException(422, "No readable text in document")
    doc = Document(kb_id=kb_id, filename=filename, size_bytes=len(content), status="ready", chunk_count=len(chunks))
    db.add(doc)
    await db.flush()
    for chunk in chunks:
        chunk.document_id = doc.id
    db.add_all(chunks)
    if kb.embedding_model.startswith("ollama:"):
        await db.flush()
        values = await vectors(current_user, db, kb.embedding_model[7:], [c.text for c in chunks])
        db.add_all([ChunkEmbedding(chunk_id=c.id,vector=v) for c,v in zip(chunks,values)])
    await db.commit()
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


@router.get("/knowledge-bases/{kb_id}/search")
async def search_documents(
    kb_id: int,
    query: str = Query(min_length=1, max_length=500),
    limit: int = Query(5, ge=1, le=10),
    threshold: float = Query(0.6, ge=0, le=1),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    kb = await db.scalar(select(KnowledgeBase).where(KnowledgeBase.id == kb_id, KnowledgeBase.user_id == current_user.id))
    if not kb: raise HTTPException(404, "Knowledge base not found")
    if kb.embedding_model.startswith("ollama:"):
        target, = await vectors(current_user,db,kb.embedding_model[7:],[query])
        rows = (await db.execute(select(Document.filename,DocumentChunk.page,DocumentChunk.text,ChunkEmbedding.vector)
            .select_from(DocumentChunk).join(Document).join(ChunkEmbedding).where(Document.kb_id == kb_id))).all()
        ranked = sorted(((sum(a*b for a,b in zip(target,r.vector)),i,r) for i,r in enumerate(rows) if len(target)==len(r.vector)), key=lambda item:-item[0])
        return [dict(rank=i,score=score,source=r.filename,page=r.page,text=r.text)
                for i,(score,_,r) in enumerate(ranked[:limit],1) if score >= threshold]
    terms = set(re.findall(r"\w+", query.casefold()))
    if not terms:
        return []
    from sqlalchemy import case
    scores = [case((DocumentChunk.text.ilike(f"%{term}%", escape="!"), 1), else_=0)
              for term in sorted(terms) if term.isalnum()]
    if not scores:
        return []
    hits = sum(scores)
    rows = await db.execute(
        select(Document.filename, DocumentChunk.page, DocumentChunk.text, hits.label("hits"))
        .join(Document, Document.id == DocumentChunk.document_id)
        .join(KnowledgeBase, KnowledgeBase.id == Document.kb_id)
        .where(KnowledgeBase.user_id == current_user.id, KnowledgeBase.id == kb_id,
               hits > 0, hits >= threshold * len(scores))
        .order_by(hits.desc(), DocumentChunk.id).limit(limit)
    )
    return [dict(rank=i, score=row.hits / len(scores), source=row.filename, page=row.page, text=row.text)
            for i, row in enumerate(rows, 1)]


@router.patch("/knowledge-bases/{kb_id}", response_model=KnowledgeBaseOut)
async def update_kb(kb_id: int, req: KnowledgeBaseCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    kb = await db.scalar(select(KnowledgeBase).where(KnowledgeBase.id==kb_id,KnowledgeBase.user_id==current_user.id).with_for_update())
    if not kb: raise HTTPException(404,"Knowledge base not found")
    if not req.name.strip(): raise HTTPException(422,"Enter a knowledge base name")
    if req.embedding_model != kb.embedding_model:
        chunks = (await db.scalars(select(DocumentChunk).join(Document).where(Document.kb_id==kb.id))).all()
        ids = [c.id for c in chunks]
        if ids: await db.execute(delete(ChunkEmbedding).where(ChunkEmbedding.chunk_id.in_(ids)))
        if req.embedding_model != "keyword":
            if not req.embedding_model.startswith("ollama:"): raise HTTPException(422,"Select an installed embedding model")
            values = await vectors(current_user,db,req.embedding_model[7:],[c.text for c in chunks] or ["check"])
            db.add_all([ChunkEmbedding(chunk_id=c.id,vector=v) for c,v in zip(chunks,values)])
    kb.name, kb.description, kb.embedding_model = req.name.strip(), req.description, req.embedding_model
    await db.commit()
    result=KnowledgeBaseOut.model_validate(kb)
    result.document_count=await db.scalar(select(func.count(Document.id)).where(Document.kb_id==kb.id))
    return result
