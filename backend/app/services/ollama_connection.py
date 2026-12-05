import httpx
from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from ..core.config import get_settings
from ..core.database import get_db
from ..core.deps import get_current_user
from ..core.security import decrypt_api_key
from ..models.api_key import ApiKey, key_expired
from ..models.provider import Provider
from ..models.user import User


async def connection(user, db, slug="ollama"):
    key = await db.scalar(select(ApiKey).join(Provider).where(
        Provider.slug == slug, ApiKey.user_id == user.id, ApiKey.is_valid.is_(True)))
    if not key:
        raise HTTPException(409, "Connect Ollama in Providers first")
    if slug != "ollama" and await key_expired(key,db):
        raise HTTPException(409,"Replace the expired key in Providers")
    base = key.base_url_override or (get_settings().ollama_base_url if slug == "ollama" else "https://ollama.com")
    token = decrypt_api_key(key.encrypted_key)
    return base.rstrip("/") + "/", {"Authorization": f"Bearer {token}"} if token else {}


async def local_client(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    base, headers = await connection(user, db)
    async with httpx.AsyncClient(base_url=base, headers=headers, timeout=httpx.Timeout(600, connect=5)) as client:
        yield client
