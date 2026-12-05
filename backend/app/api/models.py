from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.llm_model import LlmModel
from ..models.provider import Provider
from ..models.api_key import ApiKey, key_expired
from ..schemas.model import ModelOut

router = APIRouter(prefix="/models", tags=["models"])


@router.get("", response_model=list[ModelOut])
async def list_models(
    provider: str | None = Query(None),
    search: str | None = Query(None),
    free_only: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(LlmModel, Provider.slug.label("provider_slug")).join(
        Provider, LlmModel.provider_id == Provider.id
    ).where(LlmModel.is_active == True)  # noqa: E712

    keys = (await db.scalars(select(ApiKey).where(
        ApiKey.user_id == current_user.id, ApiKey.is_valid.is_(True)))).all()
    allowed = [key.provider_id for key in keys if not await key_expired(key, db)]
    query = query.where(Provider.id.in_(allowed), Provider.slug.notin_(["ollama", "ollama-cloud"]))
    if provider:
        query = query.where(Provider.slug == provider)
    if free_only:
        query = query.where(LlmModel.cost_input_per_1k == 0)
    if search:
        query = query.where(LlmModel.display_name.ilike(f"%{search}%"))

    result = await db.execute(query)
    rows = result.all()

    out = []
    for model, prov_slug in rows:
        d = ModelOut.model_validate(model)
        d.provider_slug = prov_slug
        out.append(d)
    return out
