import httpx
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from ..core.database import get_db
from ..core.config import get_settings
from ..core.deps import get_current_user
from ..core.security import encrypt_api_key, decrypt_api_key
from ..models.user import User
from ..models.provider import Provider
from ..models.api_key import ApiKey, key_expired
from ..models.llm_model import LlmModel
from ..schemas.provider import (
    ProviderOut,
    ConfigureProviderRequest,
    ConfigureProviderResponse,
    ValidateKeyResponse,
)
from ..services.litellm_gateway import validate_key as gateway_validate_key

router = APIRouter(prefix="/providers", tags=["providers"])


async def _provider_out(provider: Provider, user_id: int, db: AsyncSession) -> ProviderOut:
    # Get model count
    mc = await db.scalar(
        select(func.count()).where(LlmModel.provider_id == provider.id, LlmModel.is_active == True)  # noqa: E712
    )
    # Get user's key for this provider
    key_result = await db.execute(
        select(ApiKey).where(ApiKey.provider_id == provider.id, ApiKey.user_id == user_id)
    )
    key = key_result.scalar_one_or_none()
    valid = bool(key and key.is_valid and (provider.slug=="ollama" or not await key_expired(key, db)))
    base = key.base_url_override if key and key.base_url_override else (
        get_settings().ollama_base_url if provider.slug == "ollama" else provider.base_url)
    if valid and provider.slug in {"ollama", "ollama-cloud"}:
        token = decrypt_api_key(key.encrypted_key)
        try:
            async with httpx.AsyncClient(timeout=4) as client:
                response = await client.get(base.rstrip("/") + "/api/tags", headers={
                    "Authorization": f"Bearer {token}"} if token else {})
                response.raise_for_status()
                mc = len(response.json()["models"])
        except (httpx.HTTPError, KeyError, ValueError, TypeError):
            valid, mc = False, 0
    return ProviderOut(
        id=provider.id,
        slug=provider.slug,
        display_name=provider.display_name,
        description=provider.description,
        icon=provider.icon,
        base_url=base,
        docs_url=provider.docs_url,
        model_count=(mc or 0) if valid else 0,
        is_configured=key is not None,
        is_valid=valid,
        last_validated_at=key.last_validated_at if key else None,
    )


@router.get("", response_model=list[ProviderOut])
async def list_providers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Provider))
    providers = result.scalars().all()
    return [await _provider_out(p, current_user.id, db) for p in providers]


@router.post("/{provider_slug}/configure", response_model=ConfigureProviderResponse)
async def configure_provider(
    provider_slug: str,
    req: ConfigureProviderRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Provider).where(Provider.slug == provider_slug))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    key_result = await db.execute(
        select(ApiKey).where(ApiKey.provider_id == provider.id, ApiKey.user_id == current_user.id)
    )
    api_key = key_result.scalar_one_or_none()

    plain = req.api_key.strip()
    if not plain and provider_slug != "ollama":
        raise HTTPException(422, "Enter an API key")
    valid, message, count = await gateway_validate_key(provider_slug, plain, req.base_url_override or (get_settings().ollama_base_url if provider_slug == "ollama" else provider.base_url))
    if not valid:
        raise HTTPException(422, message)
    if valid and provider_slug == "ollama":
        message = f"Ollama detected with {count} installed models"
    if req.validate_only:
        return ConfigureProviderResponse(message=message, is_valid=True)
    encrypted = encrypt_api_key(plain)

    if api_key:
        api_key.created_at = datetime.now(timezone.utc)
        api_key.encrypted_key = encrypted
        api_key.base_url_override = req.base_url_override
        api_key.alias = req.alias
    else:
        api_key = ApiKey(
            user_id=current_user.id,
            provider_id=provider.id,
            encrypted_key=encrypted,
            base_url_override=req.base_url_override,
            alias=req.alias,
        )
        db.add(api_key)

    api_key.is_valid = True
    api_key.last_validated_at = datetime.now(timezone.utc)
    await db.commit()
    return ConfigureProviderResponse(message="Connection saved and validated", is_valid=True)


@router.post("/{provider_slug}/validate", response_model=ValidateKeyResponse)
async def validate_provider_key(
    provider_slug: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Provider).where(Provider.slug == provider_slug))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    key_result = await db.execute(
        select(ApiKey).where(ApiKey.provider_id == provider.id, ApiKey.user_id == current_user.id)
    )
    api_key = key_result.scalar_one_or_none()
    if not api_key:
        raise HTTPException(status_code=404, detail="No API key configured for this provider")

    if provider_slug != "ollama" and await key_expired(api_key,db):
        raise HTTPException(409,"Key lifetime exceeded. Save a replacement key.")
    plain_key = decrypt_api_key(api_key.encrypted_key)
    base_url = api_key.base_url_override or (get_settings().ollama_base_url if provider_slug == "ollama" else provider.base_url)

    # Real validation via provider API
    is_valid, message, live_model_count = await gateway_validate_key(
        provider_slug=provider_slug,
        api_key=plain_key,
        base_url=base_url,
    )

    api_key.is_valid = is_valid
    api_key.last_validated_at = datetime.now(timezone.utc)
    await db.commit()

    # Use live count if available, else fall back to DB count
    if not is_valid:
        model_count = 0
    elif live_model_count > 0 or provider_slug in {"ollama", "ollama-cloud"}:
        model_count = live_model_count
    else:
        model_count = await db.scalar(
            select(func.count()).where(LlmModel.provider_id == provider.id)
        ) or 0

    return ValidateKeyResponse(
        is_valid=is_valid,
        message=message,
        model_count=model_count,
    )


@router.delete("/{provider_slug}/key", status_code=204)
async def revoke_provider_key(
    provider_slug: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Provider).where(Provider.slug == provider_slug))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    key_result = await db.execute(
        select(ApiKey).where(ApiKey.provider_id == provider.id, ApiKey.user_id == current_user.id)
    )
    api_key = key_result.scalar_one_or_none()
    if api_key:
        await db.delete(api_key)
        await db.commit()
