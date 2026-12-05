from datetime import datetime
from pydantic import BaseModel


class ProviderOut(BaseModel):
    id: int
    slug: str
    display_name: str
    description: str | None
    icon: str | None
    base_url: str | None
    docs_url: str | None = None
    model_count: int = 0
    is_configured: bool = False
    is_valid: bool = False
    last_validated_at: datetime | None = None

    model_config = {"from_attributes": True}


class ConfigureProviderRequest(BaseModel):
    api_key: str
    validate_only: bool = False
    base_url_override: str | None = None
    alias: str | None = None


class ConfigureProviderResponse(BaseModel):
    message: str
    is_valid: bool


class ValidateKeyResponse(BaseModel):
    is_valid: bool
    message: str
    model_count: int | None = None
