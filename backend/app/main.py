import asyncio
from contextlib import asynccontextmanager, suppress
from .services.email_alerts import monitor
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.config import get_settings
from .core.database import engine, Base, AsyncSessionLocal
from .api import auth, providers, models, sessions, chat, traces, fine_tune, catalogue, ollama, dashboard, prompts, rag
from .services.seed import seed_providers_and_models

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # Seed initial data
    async with AsyncSessionLocal() as db:
        await seed_providers_and_models(db)
    mail = asyncio.create_task(monitor()) if settings.smtp_host and settings.smtp_sender else None
    try:
        yield
    finally:
        if mail:
            mail.cancel()
            with suppress(asyncio.CancelledError):
                await mail
        await engine.dispose()


app = FastAPI(
    title=settings.app_name,
    version="2.0.0",
    description="LLM Lab backend API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PREFIX = settings.api_v1_prefix

app.include_router(auth.router, prefix=PREFIX)
app.include_router(providers.router, prefix=PREFIX)
app.include_router(models.router, prefix=PREFIX)
app.include_router(sessions.router, prefix=PREFIX)
app.include_router(chat.router, prefix=PREFIX)
app.include_router(traces.router, prefix=PREFIX)
app.include_router(fine_tune.router, prefix=PREFIX)
app.include_router(catalogue.router, prefix=PREFIX)
app.include_router(ollama.router, prefix=PREFIX)
app.include_router(dashboard.router, prefix=PREFIX)
app.include_router(prompts.router, prefix=PREFIX)
app.include_router(rag.router, prefix=PREFIX)


@app.get("/health")
async def health():
    return {"status": "ok", "version": "3.0.0"}
