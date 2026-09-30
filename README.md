# LLM Lab

A self-hosted experimentation platform for cloud and local LLMs. Compare models side-by-side in a multi-panel playground, manage provider API keys, browse model catalogues, trace usage and cost, and run local models via Ollama — all from a glassmorphic web UI.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS, Recharts, lucide-react |
| Backend | FastAPI (Python 3.12), SQLAlchemy 2.0 async, asyncpg |
| Database | PostgreSQL 16 |
| LLM Gateway | LiteLLM (100+ providers) |
| Auth | JWT (python-jose), bcrypt (passlib), Fernet encryption |
| Observability | Langfuse (self-hosted, optional) |
| Local Models | Ollama |
| Queue | Celery + Redis |
| Object Storage | MinIO |
| Containers | Docker Compose |

---

## Features

- **Multi-panel Playground** — compare up to 4 models simultaneously with live SSE streaming, abort mid-stream, per-message thumbs ratings, and session history
- **Provider Management** — configure API keys for OpenAI, Anthropic, OpenRouter, Groq, Gemini, Ollama; key validation and encryption at rest
- **Model Catalogue** — sync and browse all available models with context length, cost, and capability filters
- **Local Models (Ollama)** — pull, list, and delete local models; live pull progress streaming
- **Observability** — trace every request with latency, token counts, cost; Langfuse integration; hourly charts
- **Dashboard** — real-time stats: active providers, total models, sessions today, estimated spend
- **Fine-Tune Studio** — 5-step wizard: select base model → upload JSONL dataset → configure QLoRA hyperparameters → live training monitor (loss curve + log console) → GGUF export + Ollama deploy. Simulation mode runs the full UI flow without a GPU.

---

## Directory Structure

```
llm-lab/
├── app/                    # Next.js App Router pages
│   ├── page.tsx            # Dashboard
│   ├── playground/         # Multi-panel chat playground
│   ├── providers/          # API key management
│   ├── catalogue/          # Model catalogue browser
│   ├── observability/      # Traces, latency, cost charts
│   ├── models/local/       # Ollama local model manager
│   └── studio/             # Fine-tuning studio (Phase 5)
├── components/
│   ├── auth/               # AuthModal (login / register)
│   └── layout/             # TopBar, Sidebar
├── lib/
│   ├── api-client.ts       # Typed frontend API client
│   ├── auth-context.tsx    # React auth context
│   ├── mock-data.ts        # Offline mock data
│   └── utils.ts            # cn() helper
├── backend/
│   └── app/
│       ├── api/            # FastAPI routers (auth, chat, providers, models, sessions, traces, dashboard, catalogue, ollama)
│       ├── core/           # Config, database, deps, security
│       ├── models/         # SQLAlchemy ORM models
│       ├── schemas/        # Pydantic request/response schemas
│       └── services/       # litellm_gateway, langfuse_tracer, catalogue_sync, seed
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- OR for manual setup:
  - [Node.js 22+](https://nodejs.org/)
  - [Python 3.12+](https://python.org/)
  - [PostgreSQL 16](https://postgresql.org/)
  - [Redis](https://redis.io/)
  - [Ollama](https://ollama.ai/) (optional, for local models)

---

## Setup — Docker Compose (recommended)

### 1. Clone the repository

```bash
git clone https://github.com/RajeshHsejar27/llm-lab.git
cd llm-lab
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in:

```env
# Database
DATABASE_URL=postgresql+asyncpg://llmlab:llmlab@db:5432/llmlab

# Security
SECRET_KEY=change-me-to-a-long-random-string
FERNET_KEY=run-python-c-"from-cryptography.fernet-import-Fernet;print(Fernet.generate_key().decode())"

# Redis
REDIS_URL=redis://redis:6379/0

# MinIO
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin

# Optional — Langfuse (self-hosted observability)
LANGFUSE_HOST=http://langfuse-server:3000
LANGFUSE_PUBLIC_KEY=
LANGFUSE_SECRET_KEY=

# Optional — provider API keys for seeding (can also be added via UI)
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=sk-ant-...
```

Generate a Fernet key:

```bash
python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### 3. Start all services

```bash
docker compose up -d
```

Services started:
| Service | URL |
|---|---|
| Frontend (Next.js) | http://localhost:3000 |
| Backend (FastAPI) | http://localhost:8000 |
| API docs (Swagger) | http://localhost:8000/docs |
| Langfuse | http://localhost:3001 |
| MinIO console | http://localhost:9001 |

### 4. Open the app

Navigate to **http://localhost:3000**, create an account, and start experimenting.

---

## Setup — Manual (no Docker)

### 1. Clone

```bash
git clone https://github.com/RajeshHsejar27/llm-lab.git
cd llm-lab
```

### 2. PostgreSQL

Create a database and user:

```sql
CREATE USER llmlab WITH PASSWORD 'llmlab';
CREATE DATABASE llmlab OWNER llmlab;
```

### 3. Backend

```bash
cd backend
python3 -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt

# Copy and edit .env
cp ../.env.example .env
# Set DATABASE_URL=postgresql+asyncpg://llmlab:llmlab@localhost:5432/llmlab
# Set SECRET_KEY and FERNET_KEY

uvicorn app.main:app --reload --port 8000
```

The backend auto-creates tables and seeds provider data on first start.

### 4. Frontend

```bash
# In the project root
npm install
npm run dev
```

Frontend runs at **http://localhost:3000**. Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api` in `.env.local` if the backend is on a different host.

### 5. Ollama (optional — local models)

Install from https://ollama.ai/download, then:

```bash
ollama serve
```

Ollama listens on `http://localhost:11434`. The backend proxies it at `/api/ollama/*`.

---

## Adding Provider API Keys

1. Go to **Providers** in the sidebar
2. Click **Configure** on any provider
3. Paste your API key and click **Save & Validate**
4. After validation, click **Sync Catalogue** to pull available models

Supported providers: OpenAI, Anthropic, OpenRouter, Groq, Gemini, Ollama

---

## Running in the Playground

1. Go to **Playground**
2. Select a model in each panel (click the model name badge)
3. Type a prompt and press **Enter** (or click Send)
4. Responses stream in real time across all panels
5. Click the **Stop** button (■) to abort mid-stream
6. Rate responses with 👍/👎 — ratings are saved and linked to Langfuse traces
7. Click **History** (🕐) to reload past sessions

---

## Observability

The **Observability** page shows:
- Total requests, average latency, total tokens, total cost
- Hourly latency and token charts (real data when backend connected)
- Per-trace table with Langfuse deeplinks (if Langfuse is configured)

---

## Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | asyncpg connection string |
| `SECRET_KEY` | Yes | JWT signing secret (min 32 chars) |
| `FERNET_KEY` | Yes | API key encryption key |
| `REDIS_URL` | No | Celery broker (defaults to redis://localhost:6379/0) |
| `LANGFUSE_HOST` | No | Langfuse server URL |
| `LANGFUSE_PUBLIC_KEY` | No | Langfuse public key |
| `LANGFUSE_SECRET_KEY` | No | Langfuse secret key |
| `OLLAMA_BASE_URL` | No | Ollama URL (defaults to http://localhost:11434) |
| `NEXT_PUBLIC_API_URL` | No | Backend API URL seen by browser (defaults to http://localhost:8000/api) |

---

## Development Notes

- All pages fall back to **mock data** when the backend is offline — you can develop the frontend without Docker running
- The backend seeds provider metadata (names, slugs, icons) on first start; no manual DB setup needed
- LiteLLM handles the provider-specific API differences; see `backend/app/services/litellm_gateway.py`
- Langfuse is fully optional — all tracer calls are no-ops when keys are not set

---

---

## Fine-Tune Studio (Phase 5)

The studio runs a full QLoRA pipeline via Celery workers.

### How it works

1. Upload a JSONL dataset (instruction/output pairs) — stored in MinIO
2. Configure LoRA rank, alpha, learning rate, epochs, quantization
3. Celery worker downloads the dataset, runs Unsloth training, exports to GGUF via llama.cpp, registers with Ollama
4. Live training monitor streams logs and loss curve via SSE
5. After training, the model is available in the **Local Models** page

### GPU support

With NVIDIA GPU (CUDA):
- The worker runs real Unsloth QLoRA training
- Install GPU extras in the worker container:
  ```bash
  pip install "unsloth[colab-new] @ git+https://github.com/unslothai/unsloth.git" trl datasets torch
  ```
- Install llama.cpp for GGUF conversion:
  ```bash
  git clone https://github.com/ggerganov/llama.cpp /opt/llama.cpp
  cd /opt/llama.cpp && pip install -r requirements.txt
  ```
- Set `LLAMA_CPP_PATH=/opt/llama.cpp` in `.env`
- Enable GPU in `docker-compose.yml` (uncomment the `deploy.resources` block under the `celery` and `ollama` services)

Without GPU (CPU / development):
- The worker automatically detects no CUDA and runs **simulation mode**
- Simulated training steps, realistic log output, placeholder GGUF, and Ollama registration all still work
- Useful for testing the full UI flow without hardware

### Supported base models (QLoRA)

| ID | HuggingFace model | VRAM |
|---|---|---|
| `llama3-8b` | `unsloth/Meta-Llama-3-8B-Instruct-bnb-4bit` | ~6 GB |
| `mistral-7b` | `unsloth/mistral-7b-instruct-v0.3-bnb-4bit` | ~5 GB |
| `phi3-mini` | `unsloth/Phi-3-mini-4k-instruct-bnb-4bit` | ~3 GB |
| `gemma2-9b` | `unsloth/gemma-2-9b-bnb-4bit` | ~7 GB |

---

## Phases

| Phase | Status | Description |
|---|---|---|
| 1 | Complete | Glassmorphic UI shell with mock data |
| 2 | Complete | FastAPI backend, PostgreSQL, JWT auth, Docker Compose |
| 3 | Complete | LiteLLM gateway, key validation, catalogue sync, Langfuse, Ollama proxy |
| 4 | Complete | Session persistence, abort streaming, per-message ratings, real dashboard stats, timeseries charts |
| 5 | Complete | Fine-Tune Studio: Celery worker, Unsloth QLoRA, GGUF export, Ollama deploy, simulation mode |
| 6 | Planned | Prompt library, RAG pipelines, cost budgets, production hardening |
