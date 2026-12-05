# Run a Studio training smoke test on an NVIDIA GPU

Use one Linux GPU host for the API, Celery worker and Ollama. This keeps the dataset fallback, logs, model exports and Ollama address accessible to both processes. Use a private development host: the example database and Redis services publish ports. This runbook has not been exercised end to end on a GPU.

## Prepare the host

1. Install an NVIDIA driver supported by your CUDA-enabled PyTorch release, Docker Compose, Ollama, Node/npm and Python 3.11. Verify that `nvidia-smi` lists the card. Allow disk space for the Ollama weights, separate Hugging Face checkpoint, adapters and GGUF export.
2. From the checkout root, copy `.env.example` to `.env` on a fresh installation. Set fresh SECRET_KEY and ENCRYPTION_KEY using the generation commands in that file. Use the same file for the API and worker. Start dependencies with `docker compose up -d db redis`. Use a native worker for these instructions so it sees the host GPU.
3. Create an isolated environment and install the backend. Install CUDA-enabled PyTorch and Unsloth using the instructions for your driver and device. Install the training extras in that same environment. Unsloth/TRL interfaces vary by release; this repository has no GPU-tested dependency lock. [Unsloth installation](https://unsloth.ai/docs/get-started/installing-+-updating)

```bash
python3.11 -m venv .venv-gpu
source .venv-gpu/bin/activate
python -m pip install -r backend/requirements.txt
# Install the CUDA PyTorch build and compatible Unsloth stack for this GPU.
python -m pip install datasets trl
python -m pip check
python - <<'PY'
from unsloth import FastLanguageModel
import inspect, torch
from trl import SFTTrainer
assert torch.cuda.is_available(), "Worker cannot see CUDA"
print(torch.cuda.get_device_name(0))
print(inspect.signature(SFTTrainer.__init__))
PY
```

The worker passes `tokenizer`, `dataset_text_field` and `max_seq_length` to SFTTrainer. If the installed trainer rejects those arguments, align the trainer and Unsloth versions before launching jobs. Install a C++ toolchain, CMake and the llama.cpp prerequisites for GGUF export. [Unsloth GGUF export guide](https://unsloth.ai/docs/basics/inference-and-deployment/saving-to-gguf)

## Start the app and worker

Run this shell setup from the checkout root in **both** backend terminals. Adjust the database credential if you changed the Compose service. The API loads other settings from the root .env.

```bash
source .venv-gpu/bin/activate
export DATABASE_URL='postgresql+asyncpg://llmlab:llmlab@127.0.0.1:5432/llmlab'
export DATABASE_URL_SYNC='postgresql://llmlab:llmlab@127.0.0.1:5432/llmlab'
export REDIS_URL='redis://127.0.0.1:6379/0'
export OLLAMA_BASE_URL='http://127.0.0.1:11434'
cd backend
```

- Terminal 1: `uvicorn app.main:app --port 8000`
- Terminal 2: `celery -A app.workers.celery_app worker --pool=solo --concurrency=1 --loglevel=INFO`. Wait for the worker to report ready and list the fine-tune task. Keep other workers off the same queue during the smoke test.
- Terminal 3, from the checkout root: `npm ci && npm run dev`. Open localhost:3000 and sign in.
- With the Ollama service running, execute `ollama pull phi3:mini` and `ollama list`. In Providers, connect local Ollama at the address above. Studio checks the installed tag and downloads the matching trainable checkpoint separately.

## Submit and verify one job

Save these two training examples as `smoke.jsonl`, one JSON object per line.

```jsonl
{"instruction":"Return the project colour.","output":"Indigo."}
{"instruction":"What colour does the project use?","output":"Indigo."}
```

In Fine-Tune Studio choose **New run**, select **phi3:mini**, upload the file and choose **4-bit**, one epoch and the lowest available adapter rank. Name the run and start training. This small dataset exercises the pipeline; it cannot establish model quality.

Verify that the job advances from queued to running, the worker reports training loss, the GGUF export finishes and the job records an Ollama model name. Run `ollama list` and `ollama run <recorded-model-name>` with a prompt. Keep the job ID, loss, GPU model and `python -m pip freeze` output with your test results. Logs default to /tmp/llmlab/logs and exports to /tmp/llmlab/models.

If the job stays queued, compare the API and worker Redis URLs. For an out-of-memory error, release loaded Ollama models with `ollama stop <name>` and inspect `nvidia-smi`; the worker uses a fixed training batch size of four. For an export failure, inspect the per-job log and available disk space. For registration failures, test Ollama connectivity from the worker host.
