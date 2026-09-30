"""
Catalogue sync endpoint — triggers a live model list refresh from provider APIs.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..core.database import get_db
from ..core.deps import get_current_user
from ..core.security import decrypt_api_key
from ..models.user import User
from ..models.provider import Provider
from ..models.api_key import ApiKey
from ..services.catalogue_sync import sync_all_providers, sync_provider_models

router = APIRouter(prefix="/catalogue", tags=["catalogue"])


@router.post("/sync")
async def sync_catalogue(
    provider_slug: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Trigger a model catalogue sync. Pass ?provider_slug= to sync one provider only.
    Returns {provider_slug: model_count}.
    """
    # Build user's key map
    key_rows = await db.execute(
        select(ApiKey, Provider)
        .join(Provider, Provider.id == ApiKey.provider_id)
        .where(ApiKey.user_id == current_user.id, ApiKey.is_valid == True)  # noqa: E712
    )
    user_keys: dict[str, tuple[str | None, str | None]] = {}
    for api_key, provider in key_rows:
        plain = decrypt_api_key(api_key.encrypted_key)
        user_keys[provider.slug] = (plain, api_key.base_url_override)

    if provider_slug:
        provider = await db.scalar(select(Provider).where(Provider.slug == provider_slug))
        if not provider:
            raise HTTPException(status_code=404, detail="Provider not found")
        key_data = user_keys.get(provider_slug, (None, None))
        count = await sync_provider_models(db, provider, *key_data)
        return {provider_slug: count}

    return await sync_all_providers(db, user_keys)
