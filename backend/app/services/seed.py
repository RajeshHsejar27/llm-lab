"""
Seeds the database with provider and model data on first startup.
"""
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..models.provider import Provider
from ..models.llm_model import LlmModel

PROVIDERS_SEED = [
    {"slug": "anthropic", "display_name": "Anthropic", "icon": "AN",
     "base_url": "https://api.anthropic.com/v1",
     "docs_url": "https://docs.anthropic.com",
     "description": "Claude model family — powerful and safe"},
    {"slug": "openai", "display_name": "OpenAI", "icon": "OA",
     "base_url": "https://api.openai.com/v1",
     "docs_url": "https://platform.openai.com/docs",
     "description": "GPT-4o, o3-mini and the GPT model family"},
    {"slug": "openrouter", "display_name": "OpenRouter", "icon": "OR",
     "base_url": "https://openrouter.ai/api/v1",
     "docs_url": "https://openrouter.ai/docs",
     "description": "Access 200+ models via a single unified API"},
    {"slug": "gemini", "display_name": "Google Gemini", "icon": "GM",
     "base_url": "https://generativelanguage.googleapis.com/v1",
     "docs_url": "https://ai.google.dev/docs",
     "description": "Gemini 2.0 Flash, Pro, and Ultra models"},
    {"slug": "groq", "display_name": "Groq", "icon": "GR",
     "base_url": "https://api.groq.com/openai/v1",
     "docs_url": "https://console.groq.com/docs",
     "description": "Blazing-fast inference on open-source models"},
    {"slug": "ollama-cloud", "display_name": "Ollama Cloud", "icon": "OC", "base_url": "https://ollama.com",
     "docs_url": "https://docs.ollama.com/cloud", "description": "Hosted Ollama models using your cloud API key."},
    {"slug": "ollama", "display_name": "Ollama", "icon": "OL",
     "base_url": "http://ollama:11434",
     "docs_url": "https://ollama.ai/docs",
     "description": "Run models locally on your own hardware"},
]

MODELS_SEED = [
    # Anthropic
    {"slug": "anthropic", "model_id": "claude-3-5-sonnet-20241022", "display_name": "Claude 3.5 Sonnet",
     "context_length": 200000, "max_output_tokens": 8192, "cost_input_per_1k": 0.003,
     "cost_output_per_1k": 0.015, "modality": "text+vision", "supports_streaming": True,
     "supports_function_calling": True, "supports_vision": True,
     "tags": ["featured", "vision", "tools"], "training_cutoff": "Apr 2024",
     "benchmarks": {"mmlu": 88.7, "humaneval": 92.0, "gsm8k": 96.4}},
    {"slug": "anthropic", "model_id": "claude-opus-5-5", "display_name": "Claude Opus 5.5",
     "context_length": 200000, "max_output_tokens": 32000, "cost_input_per_1k": 0.015,
     "cost_output_per_1k": 0.075, "modality": "text+vision", "supports_streaming": True,
     "supports_function_calling": True, "supports_vision": True,
     "tags": ["featured", "vision", "tools"], "training_cutoff": "Aug 2025",
     "benchmarks": {"mmlu": 91.2, "humaneval": 95.1, "gsm8k": 98.0}},
    # OpenAI
    {"slug": "openai", "model_id": "gpt-4o", "display_name": "GPT-4o",
     "context_length": 128000, "max_output_tokens": 16384, "cost_input_per_1k": 0.005,
     "cost_output_per_1k": 0.015, "modality": "text+vision", "supports_streaming": True,
     "supports_function_calling": True, "supports_vision": True,
     "tags": ["featured", "vision", "tools"], "training_cutoff": "Oct 2023",
     "benchmarks": {"mmlu": 88.0, "humaneval": 90.2, "gsm8k": 95.3}},
    {"slug": "openai", "model_id": "gpt-4o-mini", "display_name": "GPT-4o Mini",
     "context_length": 128000, "max_output_tokens": 16384, "cost_input_per_1k": 0.00015,
     "cost_output_per_1k": 0.0006, "modality": "text", "supports_streaming": True,
     "supports_function_calling": True, "supports_vision": False,
     "tags": ["free", "fast"], "training_cutoff": "Oct 2023",
     "benchmarks": {"mmlu": 82.0, "humaneval": 87.2, "gsm8k": 91.5}},
    # OpenRouter
    {"slug": "openrouter", "model_id": "meta-llama/llama-3.1-70b-instruct", "display_name": "Llama 3.1 70B",
     "context_length": 131072, "max_output_tokens": 4096, "cost_input_per_1k": 0.00052,
     "cost_output_per_1k": 0.00075, "modality": "text", "supports_streaming": True,
     "supports_function_calling": False, "supports_vision": False,
     "tags": ["open-source"], "training_cutoff": "Dec 2023",
     "benchmarks": {"mmlu": 83.6, "humaneval": 80.5, "gsm8k": 92.0}},
    {"slug": "openrouter", "model_id": "deepseek/deepseek-r1", "display_name": "DeepSeek R1",
     "context_length": 65536, "max_output_tokens": 8192, "cost_input_per_1k": 0.00055,
     "cost_output_per_1k": 0.00219, "modality": "text", "supports_streaming": True,
     "supports_function_calling": False, "supports_vision": False,
     "tags": ["reasoning", "open-source"], "training_cutoff": "Nov 2024",
     "benchmarks": {"mmlu": 90.8, "humaneval": 90.2, "gsm8k": 97.3}},
    # Gemini
    {"slug": "gemini", "model_id": "gemini-2.0-flash-exp", "display_name": "Gemini 2.0 Flash",
     "context_length": 1000000, "max_output_tokens": 8192, "cost_input_per_1k": 0.000075,
     "cost_output_per_1k": 0.0003, "modality": "text+vision", "supports_streaming": True,
     "supports_function_calling": True, "supports_vision": True,
     "tags": ["new", "fast", "vision"], "training_cutoff": "Jan 2025",
     "benchmarks": {"mmlu": 86.5, "humaneval": 88.0, "gsm8k": 94.2}},
    # Groq
    {"slug": "groq", "model_id": "mixtral-8x7b-32768", "display_name": "Mixtral 8x7B",
     "context_length": 32768, "max_output_tokens": 4096, "cost_input_per_1k": 0.00027,
     "cost_output_per_1k": 0.00027, "modality": "text", "supports_streaming": True,
     "supports_function_calling": True, "supports_vision": False,
     "tags": ["fast", "open-source"], "training_cutoff": "Sep 2023",
     "benchmarks": {"mmlu": 71.6, "humaneval": 60.0, "gsm8k": 74.4}},
    # Ollama (local)
    {"slug": "ollama", "model_id": "llama3:8b", "display_name": "Llama 3 8B (Local)",
     "context_length": 8192, "max_output_tokens": 4096, "cost_input_per_1k": 0.0,
     "cost_output_per_1k": 0.0, "modality": "text", "supports_streaming": True,
     "supports_function_calling": False, "supports_vision": False,
     "tags": ["local", "free"], "training_cutoff": "Dec 2023",
     "benchmarks": {"mmlu": 68.4, "humaneval": 62.0, "gsm8k": 79.6}},
    {"slug": "ollama", "model_id": "mistral:7b", "display_name": "Mistral 7B (Local)",
     "context_length": 8192, "max_output_tokens": 4096, "cost_input_per_1k": 0.0,
     "cost_output_per_1k": 0.0, "modality": "text", "supports_streaming": True,
     "supports_function_calling": False, "supports_vision": False,
     "tags": ["local", "free"], "training_cutoff": "Sep 2023",
     "benchmarks": {"mmlu": 64.2, "humaneval": 53.0, "gsm8k": 72.6}},
]


async def seed_providers_and_models(db: AsyncSession) -> None:
    # Seed providers
    slug_to_id: dict[str, int] = {}
    for pdata in PROVIDERS_SEED:
        existing = await db.scalar(select(Provider).where(Provider.slug == pdata["slug"]))
        if not existing:
            p = Provider(**pdata)
            db.add(p)
            await db.flush()
            slug_to_id[pdata["slug"]] = p.id
        else:
            slug_to_id[pdata["slug"]] = existing.id

    # Seed models
    for mdata in MODELS_SEED:
        mdata = mdata.copy()
        provider_slug = mdata.pop("slug")
        provider_id = slug_to_id.get(provider_slug)
        if not provider_id:
            continue
        existing = await db.scalar(
            select(LlmModel).where(
                LlmModel.provider_id == provider_id,
                LlmModel.model_id == mdata["model_id"],
            )
        )
        if not existing:
            m = LlmModel(provider_id=provider_id, **mdata)
            db.add(m)

    await db.commit()
