"""
Fine-tuning job management — Phase 5 full implementation.
"""
import asyncio
import json
import httpx
from ..services.ollama_connection import connection
from ..services.training_models import training_source
import os
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..core.database import get_db, AsyncSessionLocal
from ..core.deps import get_current_user
from ..models.user import User
from ..models.fine_tune_job import FineTuneJob
from ..services.minio_storage import upload_dataset

router = APIRouter(prefix="/fine-tune", tags=["fine-tune"])

LOGS_DIR = Path(os.environ.get("LOGS_DIR", "/tmp/llmlab/logs"))


def _job_to_dict(j: FineTuneJob) -> dict:
    return {
        "id": j.id,
        "name": j.name,
        "base_model": j.base_model,
        "status": j.status,
        "progress": j.progress,
        "dataset_row_count": j.dataset_row_count,
        "output_model_name": j.output_model_name,
        "final_loss": j.final_loss,
        "error_message": j.error_message,
        "config": j.config,
        "started_at": j.started_at.isoformat() if j.started_at else None,
        "completed_at": j.completed_at.isoformat() if j.completed_at else None,
        "created_at": j.created_at.isoformat() if j.created_at else None,
    }


@router.get("/jobs")
async def list_jobs(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FineTuneJob)
        .where(FineTuneJob.user_id == current_user.id)
        .order_by(FineTuneJob.created_at.desc())
    )
    return [_job_to_dict(j) for j in result.scalars().all()]


@router.get("/jobs/{job_id}")
async def get_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FineTuneJob).where(FineTuneJob.id == job_id, FineTuneJob.user_id == current_user.id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return _job_to_dict(job)


@router.post("/jobs", status_code=201)
async def create_job(
    name: str = Form(...),
    base_model: str = Form(...),
    lora_rank: int = Form(16),
    lora_alpha: int = Form(32),
    learning_rate: float = Form(2e-4),
    epochs: int = Form(3),
    quantization: str = Form("4bit"),
    dataset: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not 1 <= epochs <= 10 or not 1 <= lora_rank <= 256 or not 1 <= lora_alpha <= 512 or not 0 < learning_rate <= 1 or quantization not in {"4bit","8bit"}:
        raise HTTPException(422, "Invalid training parameters")
    if not name.strip():
        raise HTTPException(422, "Choose a supported installed checkpoint and enter a job name")
    base, headers = await connection(current_user, db)
    try:
        async with httpx.AsyncClient(base_url=base, headers=headers, timeout=10) as client:
            response = await client.get("api/tags")
            response.raise_for_status()
            source = next((training_source(m) for m in response.json()["models"] if m["name"] == base_model), None)
            if not source:
                raise HTTPException(422, "Base model is no longer installed")
    except httpx.HTTPError as error:
        raise HTTPException(503, "Could not check the local Ollama inventory") from error
    content = await dataset.read(100 * 1024 * 1024 + 1)
    if len(content) > 100 * 1024 * 1024:
        raise HTTPException(413, "Dataset exceeds 100 MB")
    row_count = 0
    try:
        for line in content.splitlines():
            if not line.strip(): continue
            row = json.loads(line)
            if not isinstance(row, dict) or not all(isinstance(row.get(k), str) and row[k].strip() for k in ("instruction","output")): raise ValueError()
            row_count += 1
        if not row_count: raise ValueError()
    except (ValueError, UnicodeError):
        raise HTTPException(422, "Each JSONL row requires instruction and output text")
    storage_path = ""
    job = FineTuneJob(
        user_id=current_user.id,
        name=name,
        base_model=base_model,
        dataset_path=storage_path,
        dataset_row_count=row_count,
        config={
            "training_source": source,
            "lora_rank": lora_rank,
            "lora_alpha": lora_alpha,
            "learning_rate": learning_rate,
            "epochs": epochs,
            "quantization": quantization,
        },
        status="pending",
    )
    db.add(job)
    await db.flush()
    job.dataset_path = await asyncio.to_thread(upload_dataset, job.id, content, "dataset.jsonl")
    await db.commit()

    # Dispatch Celery task
    try:
        from ..workers.fine_tune_task import run_fine_tune
        run_fine_tune.apply_async(args=[job.id], task_id=f"finetune-{job.id}")
        status_msg = "Training job queued — worker will start shortly"
    except Exception as e:
        job.status = "failed"
        job.error_message = "Training queue unavailable"
        await db.commit()
        raise HTTPException(503, job.error_message) from e

    return {"id": job.id, "status": "pending", "message": status_msg}


@router.delete("/jobs/{job_id}")
async def cancel_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FineTuneJob).where(FineTuneJob.id == job_id, FineTuneJob.user_id == current_user.id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status in ("completed", "failed"):
        raise HTTPException(status_code=400, detail="Cannot cancel a finished job")

    # Revoke Celery task if it has a celery_task_id
    try:
        from ..workers.celery_app import celery_app
        celery_app.control.revoke(f"finetune-{job_id}", terminate=True)
    except Exception:
        pass

    job.status = "cancelled"
    job.completed_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Job cancelled"}


@router.get("/jobs/{job_id}/logs/stream")
async def stream_logs(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """SSE endpoint that tails the job log file in real time."""
    result = await db.execute(
        select(FineTuneJob).where(FineTuneJob.id == job_id, FineTuneJob.user_id == current_user.id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    log_path = Path(job.logs_path) if job.logs_path else LOGS_DIR / f"{job_id}.log"

    async def generate():
        offset = 0
        while True:
            async with AsyncSessionLocal() as session:
                status = await session.scalar(select(FineTuneJob.status).where(FineTuneJob.id == job_id))
            if log_path.exists():
                with log_path.open() as stream:
                    stream.seek(offset)
                    for line in stream:
                        yield f"data: {line.rstrip()}\n\n"
                    offset = stream.tell()
            if status not in ("running", "pending"):
                yield f"data: [DONE status={status}]\n\n"
                break
            await asyncio.sleep(2)

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.post("/jobs/{job_id}/deploy")
async def deploy_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Re-trigger Ollama deployment for a completed job (e.g., if first attempt failed)."""
    result = await db.execute(
        select(FineTuneJob).where(FineTuneJob.id == job_id, FineTuneJob.user_id == current_user.id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status not in {"completed", "failed"} or not job.output_model_path:
        raise HTTPException(409, "This run has no deployable model")
    weights = Path(job.output_model_path)
    if not weights.is_file():
        raise HTTPException(409, "The exported GGUF is unavailable")
    base, headers = await connection(current_user, db)
    model_name = f"llmlab-job-{job.id}:v1"
    from ..workers.fine_tune_task import publish_gguf
    try:
        await asyncio.to_thread(publish_gguf, weights, model_name, base, headers)
    except (httpx.HTTPError, RuntimeError, ValueError) as error:
        raise HTTPException(502, "Ollama could not register the export") from error
    job.output_model_name, job.status, job.progress = model_name, "completed", 100
    job.error_message = None
    job.completed_at = datetime.now(timezone.utc)
    await db.commit()
    return {"model_name": model_name, "message": "Registered with Ollama"}
