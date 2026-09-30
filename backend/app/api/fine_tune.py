"""
Fine-tuning job management.
Phase 2: CRUD for job records. Phase 5: actual Celery training workers.
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User
from ..models.fine_tune_job import FineTuneJob

router = APIRouter(prefix="/fine-tune", tags=["fine-tune"])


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
    jobs = result.scalars().all()
    return [
        {
            "id": j.id,
            "name": j.name,
            "base_model": j.base_model,
            "status": j.status,
            "progress": j.progress,
            "dataset_row_count": j.dataset_row_count,
            "output_model_name": j.output_model_name,
            "final_loss": j.final_loss,
            "started_at": j.started_at,
            "completed_at": j.completed_at,
            "created_at": j.created_at,
        }
        for j in jobs
    ]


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
    # Save dataset file (Phase 5 will wire real storage via MinIO)
    content = await dataset.read()
    row_count = content.decode(errors="ignore").count("\n")

    job = FineTuneJob(
        user_id=current_user.id,
        name=name,
        base_model=base_model,
        dataset_row_count=row_count,
        config={
            "lora_rank": lora_rank,
            "lora_alpha": lora_alpha,
            "learning_rate": learning_rate,
            "epochs": epochs,
            "quantization": quantization,
        },
        status="pending",
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    # Phase 5: dispatch Celery task here
    return {"id": job.id, "status": "pending", "message": "Job created — Celery dispatch wired in Phase 5"}


@router.get("/jobs/{job_id}/logs")
async def job_logs(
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
    # Phase 5: stream real logs from file/Redis
    return {"logs": f"[Phase 5 placeholder] Job {job_id} is {job.status} ({job.progress:.0f}%)"}
