from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from ..core.database import get_db
from ..core.deps import get_current_user
from ..core.security import encrypt_api_key, decrypt_api_key
from ..models.user import User
from ..models.provider import Provider
from ..models.api_key import ApiKey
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
    return ProviderOut(
        id=provider.id,
        slug=provider.slug,
        display_name=provider.display_name,
        description=provider.description,
        icon=provider.icon,
        base_url=key.base_url_override if key and key.base_url_override else provider.base_url,
        model_count=mc or 0,
        is_configured=key is not None,
        is_valid=key.is_valid if key else False,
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

    encrypted = encrypt_api_key(req.api_key)

    if api_key:
        api_key.encrypted_key = encrypted
        api_key.base_url_override = req.base_url_override
        api_key.alias = req.alias
        api_key.is_valid = False  # will need re-validation
    else:
        api_key = ApiKey(
            user_id=current_user.id,
            provider_id=provider.id,
            encrypted_key=encrypted,
            base_url_override=req.base_url_override,
            alias=req.alias,
        )
        db.add(api_key)

    await db.commit()
    return ConfigureProviderResponse(message="API key saved successfully", is_valid=False)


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

    plain_key = decrypt_api_key(api_key.encrypted_key)
    base_url = api_key.base_url_override or provider.base_url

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
    if live_model_count > 0:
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
