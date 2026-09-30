"""
LiteLLM gateway — single entry point for all LLM calls.
Handles provider-specific key injection, streaming, cost tracking.
"""
import time
import json
import asyncio
import logging
from typing import AsyncGenerator, Optional

logger = logging.getLogger(__name__)


def _build_litellm_model(provider_slug: str, model_id: str) -> str:
    """Return the LiteLLM model string for a given provider + model."""
    prefix_map = {
        "anthropic": "",        # claude-* works directly
        "openai": "",           # gpt-* works directly
        "openrouter": "openrouter/",
        "gemini": "gemini/",
        "groq": "groq/",
        "ollama": "ollama/",
    }
    prefix = prefix_map.get(provider_slug, f"{provider_slug}/")
    # Avoid double-prefix
    if model_id.startswith(prefix):
        return model_id
    return f"{prefix}{model_id}"


async def stream_chat(
    *,
    provider_slug: str,
    model_id: str,
    messages: list[dict],
    api_key: Optional[str],
    base_url: Optional[str] = None,
    temperature: float = 0.7,
    max_tokens: int = 2048,
    top_p: float = 0.95,
    langfuse_trace_id: Optional[str] = None,
) -> AsyncGenerator[dict, None]:
    """
    Stream chat completion tokens from LiteLLM.
    Yields dicts: {"delta": str} or {"done": True, "input_tokens": int, "output_tokens": int, "latency_ms": int, "cost_usd": float}
    """
    import litellm
    litellm.drop_params = True  # ignore unsupported params per provider

    litellm_model = _build_litellm_model(provider_slug, model_id)
    kwargs: dict = {
        "model": litellm_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "top_p": top_p,
        "stream": True,
    }

    if api_key:
        kwargs["api_key"] = api_key
    if base_url:
        kwargs["api_base"] = base_url

    # Langfuse metadata via litellm callbacks (if configured)
    if langfuse_trace_id:
        kwargs["metadata"] = {"trace_id": langfuse_trace_id}

    start_ms = time.monotonic()
    input_tokens = 0
    output_tokens = 0
    cost_usd = 0.0

    try:
        response = await litellm.acompletion(**kwargs)
        async for chunk in response:
            delta = ""
            try:
                delta = chunk.choices[0].delta.content or ""
            except (AttributeError, IndexError):
                pass

            if delta:
                yield {"delta": delta}

            # Capture usage from last chunk
            try:
                usage = chunk.usage
                if usage:
                    input_tokens = getattr(usage, "prompt_tokens", 0) or 0
                    output_tokens = getattr(usage, "completion_tokens", 0) or 0
            except AttributeError:
                pass

        elapsed_ms = int((time.monotonic() - start_ms) * 1000)

        # Estimate cost via litellm if not provided in usage
        try:
            cost_usd = litellm.completion_cost(
                model=litellm_model,
                prompt_tokens=input_tokens,
                completion_tokens=output_tokens,
            )
        except Exception:
            cost_usd = 0.0

        yield {
            "done": True,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "latency_ms": elapsed_ms,
            "cost_usd": cost_usd,
        }

    except litellm.AuthenticationError as e:
        yield {"error": f"Authentication failed: {str(e)}", "done": True, "input_tokens": 0, "output_tokens": 0, "latency_ms": 0, "cost_usd": 0.0}
    except litellm.RateLimitError as e:
        yield {"error": f"Rate limited: {str(e)}", "done": True, "input_tokens": 0, "output_tokens": 0, "latency_ms": 0, "cost_usd": 0.0}
    except litellm.ContextWindowExceededError as e:
        yield {"error": f"Context window exceeded: {str(e)}", "done": True, "input_tokens": 0, "output_tokens": 0, "latency_ms": 0, "cost_usd": 0.0}
    except Exception as e:
        logger.exception("LiteLLM stream error")
        yield {"error": str(e), "done": True, "input_tokens": 0, "output_tokens": 0, "latency_ms": 0, "cost_usd": 0.0}


async def validate_key(provider_slug: str, api_key: str, base_url: Optional[str] = None) -> tuple[bool, str, int]:
    """
    Validate an API key by making a minimal test request.
    Returns (is_valid, message, model_count).
    """
    import litellm
    litellm.drop_params = True

    try:
        if provider_slug == "ollama":
            # Ollama: just ping the tags endpoint
            import httpx
            url = (base_url or "http://ollama:11434").rstrip("/") + "/api/tags"
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.get(url)
                if r.status_code == 200:
                    models = r.json().get("models", [])
                    return True, "Ollama reachable", len(models)
                return False, f"Ollama returned {r.status_code}", 0

        elif provider_slug == "openrouter":
            import httpx
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(
                    "https://openrouter.ai/api/v1/models",
                    headers={"Authorization": f"Bearer {api_key}"},
                )
                if r.status_code == 200:
                    models = r.json().get("data", [])
                    return True, "Connected", len(models)
                return False, f"HTTP {r.status_code}", 0

        elif provider_slug == "openai":
            import httpx
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(
                    "https://api.openai.com/v1/models",
                    headers={"Authorization": f"Bearer {api_key}"},
                )
                if r.status_code == 200:
                    models = r.json().get("data", [])
                    return True, "Connected", len(models)
                return False, f"HTTP {r.status_code}", 0

        elif provider_slug == "groq":
            import httpx
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(
                    "https://api.groq.com/openai/v1/models",
                    headers={"Authorization": f"Bearer {api_key}"},
                )
                if r.status_code == 200:
                    models = r.json().get("data", [])
                    return True, "Connected", len(models)
                return False, f"HTTP {r.status_code}", 0

        elif provider_slug == "anthropic":
            # Anthropic has no free models endpoint; do a minimal 1-token call
            import httpx
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.post(
                    "https://api.anthropic.com/v1/messages",
                    headers={
                        "x-api-key": api_key,
                        "anthropic-version": "2023-06-01",
                        "content-type": "application/json",
                    },
                    json={
                        "model": "claude-3-haiku-20240307",
                        "max_tokens": 1,
                        "messages": [{"role": "user", "content": "hi"}],
                    },
                )
                if r.status_code in (200, 400):  # 400 = valid key, bad request shape
                    return True, "Connected", 5
                return False, f"HTTP {r.status_code}", 0

        elif provider_slug == "gemini":
            import httpx
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(
                    f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}",
                )
                if r.status_code == 200:
                    models = r.json().get("models", [])
                    return True, "Connected", len(models)
                return False, f"HTTP {r.status_code}", 0

        return False, f"Unknown provider: {provider_slug}", 0

    except Exception as e:
        return False, f"Connection error: {str(e)[:120]}", 0
