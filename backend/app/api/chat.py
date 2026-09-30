"""
Chat streaming endpoint — Phase 3: real LiteLLM streaming with Langfuse tracing.
"""
import json
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..core.database import get_db
from ..core.deps import get_current_user
from ..core.security import decrypt_api_key
from ..models.user import User
from ..models.session import Session, Message
from ..models.trace import Trace
from ..models.provider import Provider
from ..models.api_key import ApiKey
from ..schemas.session import ChatRequest
from ..services.litellm_gateway import stream_chat
from ..services import langfuse_tracer

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["chat"])


async def _get_user_key(provider_slug: str, user_id: int, db: AsyncSession) -> tuple[str | None, str | None]:
    """Return (plain_api_key, base_url_override) for the user's key for this provider."""
    provider = await db.scalar(select(Provider).where(Provider.slug == provider_slug))
    if not provider:
        return None, None
    api_key_row = await db.scalar(
        select(ApiKey).where(ApiKey.provider_id == provider.id, ApiKey.user_id == user_id)
    )
    if not api_key_row:
        return None, None
    plain = decrypt_api_key(api_key_row.encrypted_key)
    return plain, api_key_row.base_url_override


def _provider_from_model_id(model_id: str) -> str:
    """Best-effort: infer provider slug from model_id."""
    m = model_id.lower()
    if m.startswith("claude"):
        return "anthropic"
    if m.startswith("gpt-") or m.startswith("o1") or m.startswith("o3"):
        return "openai"
    if m.startswith("gemini"):
        return "gemini"
    if m.startswith("groq/") or "llama" in m or "mixtral" in m or "whisper" in m:
        return "groq"
    if m.startswith("openrouter/") or "/" in m:
        return "openrouter"
    if m.startswith("ollama/"):
        return "ollama"
    return "unknown"


@router.post("/stream")
async def chat_stream(
    req: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Validate session ownership
    session = None
    if req.session_id:
        session = await db.scalar(
            select(Session).where(Session.id == req.session_id, Session.user_id == current_user.id)
        )
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")

    # Determine provider and fetch user's API key
    provider_slug = _provider_from_model_id(req.model_id)
    api_key_plain, base_url_override = await _get_user_key(provider_slug, current_user.id, db)

    # Persist user message
    user_content = req.messages[-1]["content"] if req.messages else ""
    user_msg_id: int | None = None
    if session:
        user_msg = Message(
            session_id=session.id,
            role="user",
            content=user_content,
            model_id=req.model_id,
        )
        db.add(user_msg)
        await db.commit()
        await db.refresh(user_msg)
        user_msg_id = user_msg.id

    async def event_stream():
        full_response = ""
        input_tokens = 0
        output_tokens = 0
        latency_ms = 0
        cost_usd = 0.0
        error_msg = None

        async for chunk in stream_chat(
            provider_slug=provider_slug,
            model_id=req.model_id,
            messages=req.messages,
            api_key=api_key_plain,
            base_url=base_url_override,
            temperature=req.temperature,
            max_tokens=req.max_tokens,
            top_p=req.top_p,
        ):
            if chunk.get("error"):
                error_msg = chunk["error"]
                yield f"data: {json.dumps({'error': error_msg, 'done': True})}\n\n"
                break

            if chunk.get("done"):
                input_tokens = chunk.get("input_tokens", 0)
                output_tokens = chunk.get("output_tokens", 0)
                latency_ms = chunk.get("latency_ms", 0)
                cost_usd = chunk.get("cost_usd", 0.0)
                yield f"data: {json.dumps(chunk)}\n\n"
            else:
                delta = chunk.get("delta", "")
                full_response += delta
                yield f"data: {json.dumps({'delta': delta})}\n\n"

        if error_msg:
            return

        # Persist assistant message + trace
        if session:
            asst_msg = Message(
                session_id=session.id,
                role="assistant",
                content=full_response,
                model_id=req.model_id,
            )
            db.add(asst_msg)
            await db.commit()
            await db.refresh(asst_msg)

            # Langfuse trace (no-op if not configured)
            langfuse_id = langfuse_tracer.create_trace(
                user_id=str(current_user.id),
                session_id=str(session.id),
                model=req.model_id,
                input_text=user_content[:2000],
                output_text=full_response[:4000],
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                latency_ms=latency_ms,
                cost_usd=cost_usd,
                tags=[provider_slug],
            )

            trace = Trace(
                session_id=session.id,
                message_id=asst_msg.id,
                user_id=current_user.id,
                model_id=req.model_id,
                provider_slug=provider_slug,
                prompt_text=user_content[:1000],
                response_text=full_response[:2000],
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                latency_ms=latency_ms,
                cost_usd=cost_usd,
                langfuse_trace_id=langfuse_id,
            )
            db.add(trace)
            await db.commit()

    return StreamingResponse(event_stream(), media_type="text/event-stream")
