# LLM Lab

> A unified platform for experimenting with, comparing, and deploying large language models — cloud or local, one interface.

## Overview

LLM Lab is a full-stack web application that gives AI engineers and researchers a single control plane for every LLM workflow: running side-by-side model comparisons, managing prompt libraries, building RAG pipelines, fine-tuning open-source models, and monitoring costs and latency in real time.

The frontend is built with Next.js 16 and a glassmorphic dark/light UI (Montserrat, Tailwind CSS, backdrop blur surfaces). Every page ships with realistic mock data so the entire app works offline — no backend or API keys required to explore. When the FastAPI backend is running, all pages seamlessly switch to live data via a typed API client with automatic mock fallback.

The backend is a FastAPI 3.12 service backed by PostgreSQL, with LiteLLM as the unified gateway to 100+ models across Anthropic, OpenAI, OpenRouter, Gemini, Groq, and Ollama. Fine-tune jobs run via Celery workers, datasets and model artifacts are stored in MinIO, and traces flow to a self-hosted Langfuse instance.

---

## Features

### Playground
- **Multi-panel comparison** — run up to 4 models side-by-side in a single session
- **Real-time streaming** — SSE token streaming with a stop-generation button
- **Per-panel controls** — system prompt (collapsible), temperature, top-P, max tokens
- **Session management** — name sessions, view history sidebar, restore past sessions
- **Session notes** — scratchpad sidebar for observations during a run
- **Model comparison report** — slide-up modal with latency / tokens / cost / quality rating comparison after responses complete; identifies best-performing panel per metric; export as JSON or Markdown
- **Prompt injection** — "Browse Prompts" panel in the top bar lets you search and insert from the Prompt Library without leaving the session
- **Export** — download the full session as a formatted Markdown file

### Model Catalogue
- Browse 200+ models across all configured providers
- Filter by provider, modality (text / vision / audio), and tags: `featured`, `free`, `new`, `open-source`, `fast`, `local`, `vision`, `tools`, `reasoning`
- See context length, input/output pricing per 1K tokens, MMLU benchmark score
- Streaming support and function-calling flags per model

### Providers
- Connect API keys for Anthropic, OpenAI, OpenRouter, Gemini, Groq, and Ollama
- Real-time key validation with status indicator: connected / warning / disconnected
- Per-provider model count
- Revoke or rotate keys; one-click model catalogue sync

### Observability
- Live trace table: timestamp, model, prompt preview, latency (ms), token count, cost, quality rating
- **Response Latency chart** — p50 latency over time per provider (line chart)
- **Cost Breakdown chart** — spend distribution by provider (donut chart)
- **Token Usage chart** — input vs output tokens per model (bar chart)
- Summary tiles: total requests, average latency, total tokens, total cost
- Optional Langfuse integration — click any trace to open the full span in Langfuse
- Thumbs-up/down ratings on playground responses feed into trace quality scores

### RAG Knowledge Base
- Create and manage multiple named knowledge bases
- Document upload modal with drag-and-drop (PDF, TXT, MD, DOCX — up to 50 MB)
- Configurable **chunk size** (256–2048 tokens) and **overlap** (0–256 tokens)
- Embedding model selection: `text-embedding-3-small`, `text-embedding-3-large`, `nomic-embed-text` (local)
- Simulated 3-stage pipeline with progress bar: Upload → Chunk → Embed
- Document list with file type badge, chunk count, indexing status (indexed / processing / error), and delete

### Prompt Library
- Save and organise reusable prompts with categories (Engineering, Education, Marketing, Productivity, …)
- Full-text search and category filter
- Prompt detail modal with copy-to-clipboard
- **"Use in Playground"** — saves prompt to `sessionStorage` and navigates directly to Playground with the prompt pre-loaded

### Fine-Tuning Studio
- 5-step wizard: Base Model → Dataset → Configuration → Training → Deploy
- Supported base models: Llama 3 8B/70B, Mistral 7B, Gemma 2B/7B, Phi-3 Mini
- Dataset upload (JSONL) or pick from saved datasets
- Hyperparameter controls: learning rate, epochs, batch size, LoRA rank/alpha, gradient checkpointing
- Live training loss chart updates during job run
- Cancel in-flight jobs; one-click deploy finished checkpoints to local Ollama
- Job history table with status, duration, and final eval loss

### Local Models (Ollama)
- Pull any model from the Ollama registry with real-time download progress streaming
- Start / stop model servers
- View parameter count and estimated VRAM usage per model
- Search and filter by name

### Settings

| Section | What you can configure |
|---------|----------------------|
| **Profile** | Display name, email, organisation |
| **Appearance** | Dark / Light theme · 7 accent colours · Glass intensity (Subtle / Default / Heavy) · Text size (S / M / L) — all persist to `localStorage` |
| **Playground** | Default provider, default temperature, streaming toggle, auto-save sessions, sync settings across panels |
| **Observability** | Enable/disable Langfuse tracing · Public key · Host URL · Trace detail level (full / minimal / none) |
| **Cost Budgets** | Daily and monthly spend limits with live progress bars; 80% threshold warning alert |
| **Notifications** | Email alerts toggle + address · Per-event toggles: budget threshold, budget exceeded, provider error, new model, fine-tune complete · Webhook URL + test button |
| **Security** | Active sessions list with per-session revoke · Session timeout (15 min / 1 hr / 8 hrs / Never) · API key rotation policy · Danger zone (delete sessions / account) |
| **Storage** | Data usage breakdown by category (sessions, datasets, models, traces) · Export all data as JSON |

### Navigation & Power Features
- **Command Palette** (`Ctrl+K` / `Cmd+K`) — fuzzy-search across all 12 pages and actions; arrow-key navigation; `Enter` to go; `Escape` to close
- **Sidebar ⌘K chip** — quick-search shortcut at the bottom of the nav, also opens the palette
- **Toast notifications** — in-app slide-in toasts (success / error / info) auto-dismiss after 3 s
- **Star-dust cursor** — canvas-based particle trail; switches to dark particles in light theme
- **Light / dark theme** — persistent across navigation; all glassmorphic surfaces and Tailwind utility classes adapt

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS |
| UI | Glassmorphic design system, Montserrat font, Recharts, lucide-react |
| Backend | FastAPI 3.12, SQLAlchemy 2.0 async (asyncpg) |
| Database | PostgreSQL 16 |
| Cache / Queue | Redis 7 + Celery workers |
| LLM Gateway | LiteLLM (100+ models, unified SSE streaming) |
| Auth | JWT (python-jose), bcrypt (passlib), Fernet for API key encryption |
| Observability | Langfuse (self-hosted, optional) |
| Local Models | Ollama |
| Object Storage | MinIO (datasets, GGUF checkpoints) |
| Infra | Docker Compose — 8 services |

---

## Getting Started

### Prerequisites

- **Node.js 18+** and npm
- **Python 3.12+** (backend only)
- **Docker & Docker Compose** (full-stack mode only)

### Frontend only — mock mode (no backend needed)

Every page works with built-in mock data when the API is unreachable.

```bash
git clone https://github.com/RajeshHsejar27/llm-lab.git
cd llm-lab
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No `.env` file, no API keys, no Docker.

### Full stack with Docker Compose

```bash
cp .env.example .env        # fill in API keys (see Environment Variables below)
docker compose up -d
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| API docs (Swagger) | http://localhost:8000/docs |
| Langfuse | http://localhost:3100 |
| MinIO console | http://localhost:9001 |

### Backend only (development)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Requires PostgreSQL and Redis running locally (or point `DATABASE_URL` / `REDIS_URL` at Docker containers).

---

## Environment Variables

Copy `.env.example` to `.env` and fill in the values you need.

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Frontend | Backend URL, e.g. `http://localhost:8000/api` |
| `DATABASE_URL` | Backend | asyncpg URL, e.g. `postgresql+asyncpg://llmlab:llmlab@localhost:5432/llmlab` |
| `DATABASE_URL_SYNC` | Backend | psycopg2 URL for Alembic migrations |
| `REDIS_URL` | Backend | e.g. `redis://localhost:6379/0` |
| `SECRET_KEY` | Backend | JWT signing secret (generate with `openssl rand -hex 32`) |
| `LITELLM_MASTER_KEY` | Backend | LiteLLM proxy master key |
| `ANTHROPIC_API_KEY` | Optional | Anthropic provider |
| `OPENAI_API_KEY` | Optional | OpenAI provider |
| `OPENROUTER_API_KEY` | Optional | OpenRouter provider |
| `GEMINI_API_KEY` | Optional | Google Gemini provider |
| `GROQ_API_KEY` | Optional | Groq provider |
| `LANGFUSE_PUBLIC_KEY` | Optional | Langfuse tracing |
| `LANGFUSE_SECRET_KEY` | Optional | Langfuse tracing |
| `LANGFUSE_HOST` | Optional | e.g. `http://localhost:3100` |
| `MINIO_ROOT_USER` | Optional | MinIO object storage (default: `minioadmin`) |
| `MINIO_ROOT_PASSWORD` | Optional | MinIO object storage (default: `minioadmin`) |

Provider API keys can also be added at runtime via **Settings → Providers** in the UI — they are encrypted with Fernet before being stored in the database.

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+K` / `Cmd+K` | Open command palette |
| `Enter` | Send message in Playground |
| `Shift+Enter` | Insert new line in Playground prompt |
| `Escape` | Close modals, palette, dropdowns |
| `↑` / `↓` | Navigate command palette results |
| Arrow keys | Navigate command palette |

---

## Architecture

```
Browser ──► Next.js 16 (App Router)
                │
                │  REST + SSE
                ▼
           FastAPI backend  ──►  LiteLLM gateway  ──►  Anthropic / OpenAI /
                │                                       OpenRouter / Gemini /
                │                                       Groq / Ollama
                ├──► PostgreSQL 16  (sessions, traces, providers, prompts, RAG)
                ├──► Redis 7        (Celery task queue)
                ├──► MinIO          (datasets, GGUF checkpoints)
                └──► Langfuse       (optional trace forwarding)
```

**Mock-first design:** `lib/api-client.ts` wraps every API call with a `try/catch` that returns typed mock data on any error. This means the full UI is explorable without any backend — useful for demos, frontend development, and CI preview environments.

**LiteLLM provider slug map:**

| Provider | Prefix |
|----------|--------|
| Anthropic | *(none)* |
| OpenAI | *(none)* |
| OpenRouter | `openrouter/` |
| Gemini | `gemini/` |
| Groq | `groq/` |
| Ollama | `ollama/` |

---

## Project Structure

```
llm-lab/
├── app/                        # Next.js App Router pages
│   ├── page.tsx                # Dashboard (stats, quick actions, recent sessions)
│   ├── playground/             # Multi-model comparison playground
│   ├── catalogue/              # Model catalogue (200+ models, filters)
│   ├── providers/              # Provider key management
│   ├── observability/          # Traces, charts, Langfuse integration
│   ├── rag/                    # RAG knowledge base management
│   ├── prompts/                # Prompt library
│   ├── studio/                 # Fine-tuning wizard (5 steps)
│   ├── models/local/           # Local Ollama model management
│   ├── help/                   # Help & manual page
│   ├── settings/               # User settings (8 sections)
│   ├── layout.tsx              # Root layout (providers, sidebar, cursor)
│   └── globals.css             # CSS variables, glassmorphic classes, theme overrides
│
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx         # Navigation sidebar with ⌘K chip
│   │   └── TopBar.tsx          # Mobile hamburger + notification bell
│   ├── ui/
│   │   ├── CommandPalette.tsx  # Ctrl+K palette (portal, fuzzy search)
│   │   ├── CommandPaletteWrapper.tsx  # Client wrapper for palette state
│   │   ├── Toast.tsx           # ToastProvider + useToast() hook
│   │   └── Tooltip.tsx         # InfoTip hover tooltip
│   ├── auth/
│   │   └── AuthModal.tsx       # Sign-in / register modal
│   ├── cursor/
│   │   └── StarDust.tsx        # Canvas particle cursor (light/dark aware)
│   └── AppearanceInit.tsx      # Restores theme/accent from localStorage on mount
│
├── lib/
│   ├── api-client.ts           # Typed API client + automatic mock fallback
│   ├── mock-data.ts            # Realistic mock data for all features
│   ├── auth-context.tsx        # React auth context (JWT, refresh)
│   └── layout-context.tsx      # Mobile sidebar open/close state
│
└── backend/
    └── app/
        ├── api/                # FastAPI routers
        │   ├── auth.py         # /auth — register, login, refresh
        │   ├── providers.py    # /providers — CRUD, validate, revoke
        │   ├── models.py       # /models — list, filter
        │   ├── catalogue.py    # /catalogue — sync trigger
        │   ├── sessions.py     # /sessions — playground session persistence
        │   ├── chat.py         # /chat/stream — SSE streaming endpoint
        │   ├── traces.py       # /traces — Langfuse trace read/write
        │   ├── fine_tune.py    # /fine-tune — job CRUD, log streaming
        │   ├── ollama.py       # /ollama — list, pull, delete local models
        │   ├── dashboard.py    # /dashboard/stats — summary tile data
        │   ├── prompts.py      # /prompts — prompt library CRUD
        │   └── rag.py          # /rag — knowledge base + document CRUD
        ├── models/             # SQLAlchemy ORM models
        └── services/
            ├── litellm_gateway.py   # LiteLLM streaming + provider routing
            ├── catalogue_sync.py    # Provider model list sync
            └── langfuse_tracer.py   # Langfuse integration (no-op if unconfigured)
```

---

## API Reference

The FastAPI backend auto-generates interactive docs:

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

Key endpoints:

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/auth/register` | Create account |
| `POST` | `/api/auth/login` | Get JWT tokens |
| `GET` | `/api/providers` | List providers with status |
| `POST` | `/api/providers/{slug}/validate` | Validate API key |
| `GET` | `/api/models` | List models (filter by provider, tag) |
| `POST` | `/api/catalogue/sync` | Trigger model catalogue sync |
| `POST` | `/api/chat/stream` | SSE streaming chat |
| `GET` | `/api/sessions` | List playground sessions |
| `GET` | `/api/traces` | List LLM traces |
| `GET` | `/api/traces/summary` | Aggregate stats for dashboard |
| `POST` | `/api/fine-tune/jobs` | Create fine-tune job |
| `GET` | `/api/ollama/models` | List local Ollama models |
| `POST` | `/api/ollama/pull` | Pull model (SSE progress) |
| `GET` | `/api/prompts` | List prompt library |
| `POST` | `/api/rag/kb` | Create knowledge base |
| `POST` | `/api/rag/kb/{id}/documents` | Upload document |
| `GET` | `/api/dashboard/stats` | Dashboard summary tile data |

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Make changes — frontend-only changes don't require the backend running (`npm run dev` is enough)
4. Run type-check: `npm run type-check`
5. Commit and open a PR

Frontend and backend are independently deployable. The mock-first API client means frontend PRs can be reviewed and tested without any backend setup.
