"""
Celery task: QLoRA fine-tuning → GGUF export → Ollama deploy.

GPU path: uses Unsloth + llama.cpp for maximum efficiency.
Training requires a CUDA-capable worker.
"""
import os
import logging
import hashlib
from datetime import datetime, timezone
from pathlib import Path

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from .celery_app import celery_app
from ..models import user, api_key, provider, llm_model, session, trace
from ..models.fine_tune_job import FineTuneJob
from ..services.minio_storage import download_dataset

logger = logging.getLogger(__name__)

DATABASE_URL_SYNC = os.environ.get(
    "DATABASE_URL_SYNC", "postgresql://llmlab:llmlab@localhost:5432/llmlab"
)
OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
MODELS_DIR = Path(os.environ.get("MODELS_DIR", "/tmp/llmlab/models"))
LOGS_DIR = Path(os.environ.get("LOGS_DIR", "/tmp/llmlab/logs"))

from ..services.training_models import TRAINING_SOURCES

BASE_MODEL_MAP = {
    **TRAINING_SOURCES,
    "llama3-8b":      "unsloth/Meta-Llama-3-8B-Instruct-bnb-4bit",
    "llama3-8b-8bit": "unsloth/Meta-Llama-3-8B-Instruct",
    "mistral-7b":     "unsloth/mistral-7b-instruct-v0.3-bnb-4bit",
    "phi3-mini":      "unsloth/Phi-3-mini-4k-instruct-bnb-4bit",
    "gemma2-9b":      "unsloth/gemma-2-9b-bnb-4bit",
    "qwen2-7b":       "unsloth/Qwen2-7B-Instruct-bnb-4bit",
}


def _sync_db_session():
    engine = create_engine(DATABASE_URL_SYNC, pool_pre_ping=True)
    Session = sessionmaker(bind=engine)
    return Session()


def _update_job(db, job_id: int, **kwargs):
    job = db.query(FineTuneJob).populate_existing().filter(FineTuneJob.id == job_id).with_for_update().first()
    if job and job.status == "cancelled":
        db.rollback()
        raise RuntimeError("Training was cancelled")
    if not job:
        return
    for k, v in kwargs.items():
        setattr(job, k, v)
    db.commit()


def _append_log(log_path: Path, line: str):
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with open(log_path, "a") as f:
        ts = datetime.now().strftime("%H:%M:%S")
        f.write(f"[{ts}] {line}\n")


def _has_gpu() -> bool:
    try:
        import torch
        return torch.cuda.is_available()
    except ImportError:
        return False


def _run_training_gpu(
    job_id: int,
    dataset_path: Path,
    base_model_hf: str,
    config: dict,
    output_dir: Path,
    log_path: Path,
    db,
):
    """Real Unsloth QLoRA training on GPU."""
    from unsloth import FastLanguageModel
    import torch
    from trl import SFTTrainer
    from transformers import TrainingArguments
    from datasets import load_dataset

    rank = config.get("lora_rank", 16)
    alpha = config.get("lora_alpha", 32)
    lr = config.get("learning_rate", 2e-4)
    epochs = config.get("epochs", 3)
    quant = config.get("quantization", "4bit")

    _append_log(log_path, f"Loading base model: {base_model_hf}")
    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=base_model_hf if quant == "4bit" else base_model_hf.removesuffix("-bnb-4bit"),
        max_seq_length=2048,
        dtype=None,
        load_in_4bit=(quant == "4bit"),
        load_in_8bit=(quant == "8bit"),
    )

    _append_log(log_path, f"Applying QLoRA — r={rank}, alpha={alpha}")
    model = FastLanguageModel.get_peft_model(
        model,
        r=rank,
        lora_alpha=alpha,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "up_proj", "down_proj"],
        lora_dropout=0,
        bias="none",
        use_gradient_checkpointing="unsloth",
    )

    _append_log(log_path, f"Loading dataset: {dataset_path}")
    ds = load_dataset("json", data_files=str(dataset_path), split="train")
    row_count = len(ds)
    _update_job(db, job_id, dataset_row_count=row_count, status="running")

    def _format(example):
        return {"text": f"### Instruction:\n{example['instruction']}\n\n### Response:\n{example.get('output', example.get('response', ''))}"}

    ds = ds.map(_format)

    steps_per_epoch = max(1, row_count // 4)
    total_steps = steps_per_epoch * epochs

    from transformers import TrainerCallback

    class ProgressCallback(TrainerCallback):
        def on_log(self, args, state, control, logs=None, **kwargs):
            if not logs:
                return
            loss = logs.get("loss", None)
            step = state.global_step
            pct = min(85.0, (step / max(1, state.max_steps)) * 85)
            msg = f"[step {step:4d}] loss={loss:.3f} | lr={logs.get('learning_rate', 0):.2e}" if loss else f"[step {step:4d}]"
            _append_log(log_path, msg)
            _update_job(db, job_id, progress=pct)

    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=ds,
        dataset_text_field="text",
        max_seq_length=2048,
        args=TrainingArguments(
            per_device_train_batch_size=4,
            gradient_accumulation_steps=4,
            warmup_steps=10,
            num_train_epochs=epochs,
            learning_rate=lr,
            fp16=not torch.cuda.is_bf16_supported(),
            bf16=torch.cuda.is_bf16_supported(),
            logging_steps=50,
            optim="adamw_8bit",
            output_dir=str(output_dir),
            save_strategy="no",
        ),
        callbacks=[ProgressCallback()],
    )

    _append_log(log_path, f"Training started — {total_steps} steps, {epochs} epochs")
    result = trainer.train()
    final_loss = result.training_loss
    _update_job(db, job_id, progress=85.0, final_loss=final_loss)
    _append_log(log_path, f"Training complete. Final loss: {final_loss:.4f}")

    # Save LoRA adapters
    lora_dir = output_dir / "lora"
    model.save_pretrained(str(lora_dir))
    tokenizer.save_pretrained(str(lora_dir))
    _append_log(log_path, "LoRA adapters saved.")

    return model, tokenizer, lora_dir


def _deploy_to_ollama(gguf_path, model_name, db, user_id):
    from ..models.api_key import ApiKey
    from ..models.provider import Provider
    from ..core.security import decrypt_api_key
    from ..core.config import get_settings

    key = db.query(ApiKey).join(Provider).filter(
        Provider.slug == "ollama", ApiKey.user_id == user_id, ApiKey.is_valid.is_(True)
    ).one_or_none()
    if key is None:
        raise RuntimeError("Reconnect the local Ollama provider before deployment")
    base = key.base_url_override or get_settings().ollama_base_url
    token = decrypt_api_key(key.encrypted_key)
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    publish_gguf(gguf_path, model_name, base, headers)


def publish_gguf(gguf_path, model_name, base, headers):
    with gguf_path.open("rb") as weights, httpx.Client(
        base_url=base.rstrip("/") + "/", headers=headers, timeout=600
    ) as client:
        digest = "sha256:" + hashlib.file_digest(weights, "sha256").hexdigest()
        weights.seek(0)
        client.post(f"api/blobs/{digest}", content=weights).raise_for_status()
        response = client.post("api/create", json={
            "model": model_name, "files": {gguf_path.name: digest}, "stream": False
        })
        response.raise_for_status()
        if response.json().get("status") != "success":
            raise RuntimeError("Ollama did not confirm model creation")


@celery_app.task(bind=True, name="app.workers.fine_tune_task.run_fine_tune")
def run_fine_tune(self, job_id: int):
    """Main Celery task — runs the full fine-tune → GGUF → Ollama pipeline."""
    db = _sync_db_session()
    try:
        job = db.query(FineTuneJob).filter(FineTuneJob.id == job_id).first()
        if not job or job.status != "pending":
            return {"error": f"Job {job_id} not found"}

        LOGS_DIR.mkdir(parents=True, exist_ok=True)
        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        log_path = LOGS_DIR / f"{job_id}.log"
        output_dir = MODELS_DIR / str(job_id)
        output_dir.mkdir(parents=True, exist_ok=True)

        _update_job(db, job_id,
            status="running",
            started_at=datetime.now(timezone.utc),
            logs_path=str(log_path),
            progress=0.0,
        )
        _append_log(log_path, f"Job {job_id} started: {job.name}")

        # Load dataset
        dataset_path = download_dataset(job.dataset_path)

        base_model_id = job.base_model
        base_model_hf = (job.config or {}).get("training_source") or BASE_MODEL_MAP.get(base_model_id, base_model_id)
        config = job.config or {}
        if not _has_gpu():
            raise RuntimeError("Training requires a worker with CUDA and the GPU training dependencies")
        model, tokenizer, _ = _run_training_gpu(
            job_id, dataset_path, base_model_hf, config, output_dir, log_path, db)

        _update_job(db, job_id, progress=88.0)
        _append_log(log_path, "Converting to GGUF...")

        export_dir = output_dir / "gguf"
        model.save_pretrained_gguf(str(export_dir), tokenizer, quantization_method="q4_k_m")
        files = list(export_dir.rglob("*.gguf"))
        if len(files) != 1:
            raise RuntimeError("Expected one GGUF model from the training export")
        gguf_path = files[0]
        _update_job(db, job_id, progress=95, output_model_path=str(gguf_path))
        model_name = f"llmlab-job-{job.id}:v1"
        _deploy_to_ollama(gguf_path, model_name, db, job.user_id)
        _update_job(db, job_id, status="completed", progress=100, output_model_name=model_name,
                    completed_at=datetime.now(timezone.utc))
        _append_log(log_path, f"Model available as '{model_name}' in Ollama.")
        return {"status": "completed", "model_name": model_name}

    except Exception as exc:
        logger.exception("Fine-tune job %s failed", job_id)
        try:
            log_path = LOGS_DIR / f"{job_id}.log"
            _append_log(log_path, f"FATAL ERROR: {exc}")
            _update_job(db, job_id, status="failed", error_message=str(exc)[:500])
        except Exception:
            pass
        raise
    finally:
        db.close()
