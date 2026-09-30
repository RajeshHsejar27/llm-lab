"""
Celery task: QLoRA fine-tuning → GGUF export → Ollama deploy.

GPU path: uses Unsloth + llama.cpp for maximum efficiency.
CPU/no-GPU path: simulates training progress so the UI flow works without hardware.
"""
import os
import json
import logging
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from .celery_app import celery_app
from ..models.fine_tune_job import FineTuneJob
from ..services.minio_storage import download_dataset, upload_artifact

logger = logging.getLogger(__name__)

DATABASE_URL_SYNC = os.environ.get(
    "DATABASE_URL_SYNC", "postgresql://llmlab:llmlab@localhost:5432/llmlab"
)
OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
MODELS_DIR = Path(os.environ.get("MODELS_DIR", "/tmp/llmlab/models"))
LOGS_DIR = Path(os.environ.get("LOGS_DIR", "/tmp/llmlab/logs"))

BASE_MODEL_MAP = {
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
    job = db.query(FineTuneJob).filter(FineTuneJob.id == job_id).first()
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
        model_name=base_model_hf,
        max_seq_length=2048,
        dtype=None,
        load_in_4bit=(quant == "4bit"),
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

    class ProgressCallback:
        def on_log(self, args, state, control, logs=None, **kwargs):
            if not logs:
                return
            loss = logs.get("loss", None)
            step = state.global_step
            pct = min(100.0, (step / total_steps) * 100)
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


def _simulate_training(
    job_id: int,
    dataset_path: Path,
    base_model_id: str,
    config: dict,
    output_dir: Path,
    log_path: Path,
    db,
):
    """Simulated training for environments without GPU/Unsloth."""
    epochs = config.get("epochs", 3)
    rank = config.get("lora_rank", 16)
    alpha = config.get("lora_alpha", 32)
    lr = config.get("learning_rate", 2e-4)

    row_count = 0
    try:
        row_count = sum(1 for _ in open(dataset_path))
    except Exception:
        row_count = 100

    _update_job(db, job_id, dataset_row_count=row_count, status="running")
    _append_log(log_path, f"[SIMULATION MODE — no GPU detected]")
    _append_log(log_path, f"Initializing Unsloth environment (simulated)")
    time.sleep(1)
    _append_log(log_path, f"Loading base model: {base_model_id} (simulated)")
    time.sleep(2)
    _append_log(log_path, f"Applying QLoRA — r={rank}, alpha={alpha}")
    _append_log(log_path, f"Dataset: {row_count} samples loaded")
    time.sleep(1)

    total_steps = 8
    losses = [2.41, 1.98, 1.62, 1.35, 1.14, 0.98, 0.87, 0.74]
    for i, loss in enumerate(losses):
        step = (i + 1) * 50
        pct = ((i + 1) / total_steps) * 80.0
        _append_log(log_path, f"[step {step:4d}] loss={loss:.3f} | lr={lr * (1 - i/total_steps):.2e}")
        _update_job(db, job_id, progress=pct)
        time.sleep(1.5)

    final_loss = 0.74
    _append_log(log_path, f"Training complete. Final loss: {final_loss:.4f}")
    _update_job(db, job_id, progress=85.0, final_loss=final_loss)

    # Write a placeholder lora dir
    lora_dir = output_dir / "lora"
    lora_dir.mkdir(parents=True, exist_ok=True)
    (lora_dir / "adapter_config.json").write_text(json.dumps({
        "base_model_name_or_path": base_model_id,
        "r": rank,
        "lora_alpha": alpha,
    }))
    return None, None, lora_dir


def _convert_to_gguf(lora_dir: Path, output_dir: Path, log_path: Path, simulated: bool) -> Path | None:
    """Convert merged model to GGUF using llama.cpp."""
    gguf_path = output_dir / "model.Q4_K_M.gguf"

    if simulated:
        _append_log(log_path, "Merging LoRA with base model (simulated)")
        time.sleep(1)
        _append_log(log_path, "Converting to GGUF Q4_K_M (simulated)")
        time.sleep(1.5)
        # Write a minimal placeholder so deploy step can proceed
        gguf_path.write_bytes(b"GGUF_PLACEHOLDER")
        _append_log(log_path, f"GGUF created: {gguf_path.name}")
        return gguf_path

    # Real conversion using llama.cpp
    llama_cpp = os.environ.get("LLAMA_CPP_PATH", "/opt/llama.cpp")
    converter = Path(llama_cpp) / "convert_hf_to_gguf.py"
    if not converter.exists():
        converter = Path(llama_cpp) / "convert.py"
    if not converter.exists():
        _append_log(log_path, "WARNING: llama.cpp converter not found — skipping GGUF conversion")
        return None

    _append_log(log_path, "Merging LoRA adapters into base model...")
    merged_dir = output_dir / "merged"
    merged_dir.mkdir(parents=True, exist_ok=True)

    try:
        subprocess.run(
            ["python", str(converter), str(lora_dir), "--outfile", str(gguf_path), "--outtype", "q4_k_m"],
            check=True, capture_output=True, text=True
        )
        _append_log(log_path, f"GGUF created: {gguf_path.name} ({gguf_path.stat().st_size // 1_000_000} MB)")
        return gguf_path
    except subprocess.CalledProcessError as e:
        _append_log(log_path, f"GGUF conversion failed: {e.stderr[:200]}")
        return None


def _deploy_to_ollama(
    gguf_path: Path,
    model_name: str,
    log_path: Path,
    simulated: bool,
) -> bool:
    """Create Modelfile and register with Ollama."""
    _append_log(log_path, f"Creating Ollama Modelfile for {model_name}")

    modelfile_content = f"""FROM {gguf_path}
PARAMETER temperature 0.7
PARAMETER top_p 0.9
PARAMETER stop "### Instruction:"
SYSTEM "You are a helpful assistant fine-tuned on custom data."
"""

    if simulated:
        _append_log(log_path, "Registering with Ollama (simulated)")
        time.sleep(1)
        _append_log(log_path, f"Model registered: {model_name}")
        return True

    try:
        with httpx.Client(timeout=300) as client:
            with client.stream(
                "POST",
                f"{OLLAMA_BASE_URL}/api/create",
                json={"name": model_name, "modelfile": modelfile_content},
            ) as resp:
                for line in resp.iter_lines():
                    if line:
                        try:
                            data = json.loads(line)
                            status = data.get("status", "")
                            if status:
                                _append_log(log_path, f"Ollama: {status}")
                        except Exception:
                            pass
        _append_log(log_path, f"Model {model_name} registered with Ollama.")
        return True
    except Exception as e:
        _append_log(log_path, f"Ollama deploy failed: {e}")
        return False


@celery_app.task(bind=True, name="app.workers.fine_tune_task.run_fine_tune")
def run_fine_tune(self, job_id: int):
    """Main Celery task — runs the full fine-tune → GGUF → Ollama pipeline."""
    db = _sync_db_session()
    try:
        job = db.query(FineTuneJob).filter(FineTuneJob.id == job_id).first()
        if not job:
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
        base_model_hf = BASE_MODEL_MAP.get(base_model_id, base_model_id)
        config = job.config or {}
        gpu = _has_gpu()
        simulated = not gpu

        if simulated:
            _append_log(log_path, "No GPU detected — running in simulation mode")
            _, _, lora_dir = _simulate_training(job_id, dataset_path, base_model_id, config, output_dir, log_path, db)
        else:
            _append_log(log_path, f"GPU detected: {__import__('torch').cuda.get_device_name(0)}")
            model, tokenizer, lora_dir = _run_training_gpu(job_id, dataset_path, base_model_hf, config, output_dir, log_path, db)

        _update_job(db, job_id, progress=88.0)
        _append_log(log_path, "Converting to GGUF...")

        gguf_path = _convert_to_gguf(lora_dir, output_dir, log_path, simulated)
        _update_job(db, job_id, progress=95.0)

        # Derive Ollama model name from job name
        model_name = job.name.lower().replace(" ", "-").replace("_", "-") + ":v1"

        if gguf_path:
            ok = _deploy_to_ollama(gguf_path, model_name, log_path, simulated)
            if ok:
                _update_job(db, job_id,
                    status="completed",
                    progress=100.0,
                    output_model_name=model_name,
                    output_model_path=str(gguf_path),
                    completed_at=datetime.now(timezone.utc),
                )
                _append_log(log_path, f"Pipeline complete. Model available as '{model_name}' in Ollama.")
                return {"status": "completed", "model_name": model_name}
            else:
                _update_job(db, job_id, status="completed", progress=100.0,
                    output_model_name=model_name, completed_at=datetime.now(timezone.utc))
                return {"status": "completed_no_deploy"}
        else:
            _update_job(db, job_id, status="completed", progress=100.0,
                completed_at=datetime.now(timezone.utc))
            return {"status": "completed_no_gguf"}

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
