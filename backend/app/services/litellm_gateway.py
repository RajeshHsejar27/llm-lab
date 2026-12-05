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
        "anthropic": "anthropic/",
        "openai": "openai/",
        "openrouter": "openrouter/",
        "gemini": "gemini/",
        "groq": "groq/",
        "ollama": "ollama/",
        "ollama-cloud": "openai/",
    }
    prefix = prefix_map.get(provider_slug, f"{provider_slug}/")
    if provider_slug == "openrouter":
        return f"{prefix}{model_id}"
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

    if provider_slug in {"openrouter", "openai"}:
        kwargs["stream_options"] = {"include_usage": True}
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
            input_cost, output_cost = litellm.cost_per_token(
                model=litellm_model,
                prompt_tokens=input_tokens,
                completion_tokens=output_tokens,
            )
            cost_usd = input_cost + output_cost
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
    import httpx

    defaults = {
        "ollama": "http://ollama:11434",
        "ollama-cloud": "https://ollama.com",
        "openrouter": "https://openrouter.ai/api/v1",
        "openai": "https://api.openai.com/v1",
        "groq": "https://api.groq.com/openai/v1",
        "anthropic": "https://api.anthropic.com/v1",
        "gemini": "https://generativelanguage.googleapis.com/v1beta",
    }
    if provider_slug not in defaults:
        return False, "Unknown provider", 0
    base = (base_url or defaults[provider_slug]).rstrip("/")
    path = {"openrouter": "/key", "ollama": "/api/tags"}.get(provider_slug, "/models")
    headers = {"Authorization": f"Bearer {api_key}"}
    if provider_slug == "anthropic":
        headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01"}
    elif provider_slug == "gemini":
        headers = {"x-goog-api-key": api_key}
    elif provider_slug == "ollama" and not api_key:
        headers = {}

    try:
        async with httpx.AsyncClient(timeout=10, follow_redirects=False) as client:
            if provider_slug == "ollama-cloud":
                response = await client.post(base + "/api/me", headers=headers)
                if response.status_code == 200 and isinstance(response.json(), dict):
                    return True, "Cloud account authenticated", 0
                return False, f"Cloud sign-in returned HTTP {response.status_code}", 0
            response = await client.get(base + path, headers=headers)
            if response.status_code == 200 and base != defaults[provider_slug] and provider_slug != "ollama":
                anonymous = await client.get(base + path)
                if anonymous.status_code not in (401, 403):
                    return False, "Endpoint reached. This endpoint could not confirm that the key authenticated the request.", 0
        if response.status_code in (401, 403):
            return False, "Endpoint reached. Credentials rejected or access denied.", 0
        if response.status_code != 200:
            return False, f"Endpoint returned HTTP {response.status_code}. Check the base URL.", 0
        payload = response.json()
        field = "models" if provider_slug in {"ollama", "gemini"} else "data"
        data = payload.get(field) if isinstance(payload, dict) else None
        if provider_slug == "openrouter" and isinstance(data, dict) and data.get("label") is not None:
            return True, "Endpoint reached and key accepted", 0
        if provider_slug != "openrouter" and isinstance(data, list):
            return True, "Ollama reachable" if provider_slug == "ollama" else "Endpoint reached and key accepted", len(data)
        return False, "Endpoint reached but returned an unexpected provider response", 0
    except httpx.RequestError:
        return False, "Could not reach the configured endpoint", 0
    except (ValueError, httpx.InvalidURL):
        return False, "Invalid endpoint URL or response", 0
