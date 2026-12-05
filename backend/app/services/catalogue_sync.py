"""
Model catalogue sync service.
Fetches model lists from each provider API and upserts into the DB.
"""
import logging
from typing import Optional
import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..models.provider import Provider
from ..models.llm_model import LlmModel
from ..core.security import decrypt_api_key
from ..models.api_key import ApiKey

logger = logging.getLogger(__name__)

TIMEOUT = httpx.Timeout(20.0)


async def _fetch_openrouter_models(api_key: str | None) -> list[dict]:
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.get(
            "https://openrouter.ai/api/v1/models",
            headers={"Authorization": f"Bearer {api_key}"} if api_key else {},
        )
        r.raise_for_status()
    models = []
    for m in r.json().get("data", []):
        pricing = m.get("pricing", {})
        try:
            cost_in = float(pricing.get("prompt", 0)) * 1000
            cost_out = float(pricing.get("completion", 0)) * 1000
        except (TypeError, ValueError):
            cost_in = cost_out = 0.0
        ctx = m.get("context_length") or 0
        models.append({
            "model_id": m["id"],
            "display_name": m.get("name", m["id"]),
            "context_length": int(ctx),
            "max_output_tokens": None,
            "cost_input_per_1k": cost_in,
            "cost_output_per_1k": cost_out,
            "modality": "text+vision" if m.get("architecture", {}).get("modality") == "multimodal" else "text",
            "supports_streaming": True,
            "supports_function_calling": False,
            "supports_vision": "vision" in str(m.get("name", "")).lower(),
            "tags": [],
            "benchmarks": {},
            "training_cutoff": None,
        })
    return models


async def _fetch_openai_models(api_key: str) -> list[dict]:
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.get(
            "https://api.openai.com/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
        )
        r.raise_for_status()
    # Only keep chat-capable models
    CHAT_PREFIX = ("gpt-", "o1", "o3", "chatgpt")
    models = []
    for m in r.json().get("data", []):
        mid = m["id"]
        if not any(mid.startswith(p) for p in CHAT_PREFIX):
            continue
        models.append({
            "model_id": mid,
            "display_name": mid,
            "context_length": 128000,
            "max_output_tokens": 16384,
            "cost_input_per_1k": 0.005,
            "cost_output_per_1k": 0.015,
            "modality": "text",
            "supports_streaming": True,
            "supports_function_calling": True,
            "supports_vision": "vision" in mid or "4o" in mid,
            "tags": [],
            "benchmarks": {},
            "training_cutoff": None,
        })
    return models


async def _fetch_groq_models(api_key: str) -> list[dict]:
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
        )
        r.raise_for_status()
    models = []
    for m in r.json().get("data", []):
        models.append({
            "model_id": m["id"],
            "display_name": m.get("id", m["id"]),
            "context_length": m.get("context_window", 32768),
            "max_output_tokens": None,
            "cost_input_per_1k": 0.0,
            "cost_output_per_1k": 0.0,
            "modality": "text",
            "supports_streaming": True,
            "supports_function_calling": True,
            "supports_vision": False,
            "tags": ["fast"],
            "benchmarks": {},
            "training_cutoff": None,
        })
    return models


async def _fetch_gemini_models(api_key: str) -> list[dict]:
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.get(
            f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}",
        )
        r.raise_for_status()
    models = []
    for m in r.json().get("models", []):
        name = m.get("name", "").replace("models/", "")
        if "gemini" not in name.lower():
            continue
        models.append({
            "model_id": name,
            "display_name": m.get("displayName", name),
            "context_length": m.get("inputTokenLimit", 32768),
            "max_output_tokens": m.get("outputTokenLimit", 8192),
            "cost_input_per_1k": 0.000075,
            "cost_output_per_1k": 0.0003,
            "modality": "text+vision",
            "supports_streaming": True,
            "supports_function_calling": True,
            "supports_vision": True,
            "tags": [],
            "benchmarks": {},
            "training_cutoff": None,
        })
    return models


async def _fetch_ollama_models(base_url: str) -> list[dict]:
    url = base_url.rstrip("/") + "/api/tags"
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.get(url)
        r.raise_for_status()
    models = []
    for m in r.json().get("models", []):
        name = m.get("name", "unknown")
        size_gb = m.get("size", 0) / (1024 ** 3)
        models.append({
            "model_id": name,
            "display_name": f"{name} (Local)",
            "context_length": 8192,
            "max_output_tokens": 4096,
            "cost_input_per_1k": 0.0,
            "cost_output_per_1k": 0.0,
            "modality": "text",
            "supports_streaming": True,
            "supports_function_calling": False,
            "supports_vision": "llava" in name.lower() or "vision" in name.lower(),
            "tags": ["local", "free"],
            "benchmarks": {},
            "training_cutoff": None,
        })
        _ = size_gb  # could be stored later
    return models


async def sync_provider_models(
    db: AsyncSession,
    provider: Provider,
    api_key_plain: Optional[str],
    base_url: Optional[str] = None,
) -> int:
    """
    Fetch the model list for one provider and upsert into DB.
    Returns count of models upserted.
    """
    try:
        if provider.slug == "openrouter":
            models_data = await _fetch_openrouter_models(api_key_plain)
        elif provider.slug == "openai" and api_key_plain:
            models_data = await _fetch_openai_models(api_key_plain)
        elif provider.slug == "groq" and api_key_plain:
            models_data = await _fetch_groq_models(api_key_plain)
        elif provider.slug == "gemini" and api_key_plain:
            models_data = await _fetch_gemini_models(api_key_plain)
        elif provider.slug == "ollama":
            url = base_url or "http://ollama:11434"
            models_data = await _fetch_ollama_models(url)
        else:
            # Anthropic: no public models list endpoint; keep seeded models
            return 0

        count = 0
        for mdata in models_data:
            existing = await db.scalar(
                select(LlmModel).where(
                    LlmModel.provider_id == provider.id,
                    LlmModel.model_id == mdata["model_id"],
                )
            )
            if existing:
                # Update pricing and context info
                for field in ("context_length", "max_output_tokens", "cost_input_per_1k",
                              "cost_output_per_1k", "display_name", "supports_vision"):
                    if mdata.get(field) is not None:
                        setattr(existing, field, mdata[field])
            else:
                m = LlmModel(provider_id=provider.id, is_active=True, **mdata)
                db.add(m)
            count += 1

        await db.commit()
        logger.info("Synced %d models for provider %s", count, provider.slug)
        return count

    except Exception as e:
        logger.error("Catalogue sync failed for %s: %s", provider.slug, e)
        await db.rollback()
        return 0


async def sync_all_providers(db: AsyncSession, user_api_keys: dict[str, tuple[str, Optional[str]]]) -> dict[str, int]:
    """
    user_api_keys: {provider_slug: (plain_api_key, base_url_override)}
    Returns {provider_slug: model_count}
    """
    result_map = await db.execute(select(Provider))
    providers = result_map.scalars().all()
    results = {}
    for provider in providers:
        key_data = user_api_keys.get(provider.slug, (None, None))
        plain_key, base_url = key_data
        count = await sync_provider_models(db, provider, plain_key, base_url)
        results[provider.slug] = count
    return results
