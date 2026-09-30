"""
Langfuse tracing integration.
All calls are no-ops when Langfuse is not configured.
"""
import logging
from typing import Optional

logger = logging.getLogger(__name__)

_client = None
_enabled = False


def _get_client():
    global _client, _enabled
    if _client is not None:
        return _client
    from ..core.config import get_settings
    s = get_settings()
    if not s.langfuse_secret_key or not s.langfuse_public_key:
        _enabled = False
        return None
    try:
        from langfuse import Langfuse
        _client = Langfuse(
            secret_key=s.langfuse_secret_key,
            public_key=s.langfuse_public_key,
            host=s.langfuse_host,
        )
        _enabled = True
        logger.info("Langfuse tracing enabled at %s", s.langfuse_host)
        return _client
    except Exception as e:
        logger.warning("Langfuse init failed: %s", e)
        _enabled = False
        return None


def create_trace(
    *,
    user_id: str,
    session_id: Optional[str] = None,
    model: str,
    input_text: str,
    output_text: str,
    input_tokens: int,
    output_tokens: int,
    latency_ms: int,
    cost_usd: float,
    tags: Optional[list[str]] = None,
) -> Optional[str]:
    """
    Create a Langfuse trace. Returns the trace_id or None if Langfuse is disabled.
    """
    client = _get_client()
    if not client:
        return None
    try:
        trace = client.trace(
            user_id=str(user_id),
            session_id=str(session_id) if session_id else None,
            name="llm_call",
            input=input_text,
            output=output_text,
            tags=tags or [],
            metadata={"model": model, "cost_usd": cost_usd},
        )
        # Log generation span
        trace.generation(
            name="completion",
            model=model,
            input=input_text,
            output=output_text,
            usage={
                "input": input_tokens,
                "output": output_tokens,
                "total": input_tokens + output_tokens,
            },
            completion_start_time=None,
        )
        client.flush()
        return trace.id
    except Exception as e:
        logger.warning("Langfuse trace failed: %s", e)
        return None
