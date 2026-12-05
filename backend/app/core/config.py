import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


# Resolve .env relative to this file (project root), not the working directory
# backend/app/core/config.py -> 4 levels up = project root
_ENV_FILE = str(Path(__file__).resolve().parent.parent.parent.parent / ".env")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=_ENV_FILE, extra="ignore")

    # App
    app_name: str = "LLM Lab API"
    api_v1_prefix: str = "/api"
    debug: bool = False

    # Database
    database_url: str = "postgresql+asyncpg://llmlab:llmlab@db:5432/llmlab"
    database_url_sync: str = "postgresql://llmlab:llmlab@db:5432/llmlab"

    # Auth
    secret_key: str = "CHANGE_ME_IN_PRODUCTION_USE_openssl_rand_hex_32"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    # Encryption (Fernet key for API keys at rest)
    encryption_key: str = "CHANGE_ME_RUN_python_-c_Fernet.generate_key()"

    # Redis / Celery
    redis_url: str = "redis://redis:6379/0"

    # Langfuse
    langfuse_secret_key: str = ""
    langfuse_public_key: str = ""
    langfuse_host: str = "http://langfuse:3000"

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_sender: str = ""
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_starttls: bool = True

    # Ollama
    ollama_base_url: str = "http://ollama:11434"

    # MinIO / S3
    minio_endpoint: str = "http://minio:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket_datasets: str = "datasets"
    minio_bucket_models: str = "models"

    # CORS
    cors_origins: list[str] = ["http://localhost:3000", "http://frontend:3000"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
