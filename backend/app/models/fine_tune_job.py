from datetime import datetime, timezone
from sqlalchemy import String, Integer, Float, ForeignKey, DateTime, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column
from ..core.database import Base


class FineTuneJob(Base):
    __tablename__ = "fine_tune_jobs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    base_model: Mapped[str] = mapped_column(String(100), nullable=False)
    dataset_path: Mapped[str] = mapped_column(String(500), nullable=True)
    dataset_row_count: Mapped[int] = mapped_column(Integer, nullable=True)
    config: Mapped[dict] = mapped_column(JSON, default=dict)  # LoRA hyperparams
    status: Mapped[str] = mapped_column(String(30), default="pending")  # pending|running|completed|failed
    progress: Mapped[float] = mapped_column(Float, default=0.0)  # 0.0 – 100.0
    logs_path: Mapped[str] = mapped_column(String(500), nullable=True)
    output_model_name: Mapped[str] = mapped_column(String(200), nullable=True)
    output_model_path: Mapped[str] = mapped_column(String(500), nullable=True)
    final_loss: Mapped[float] = mapped_column(Float, nullable=True)
    error_message: Mapped[str] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
