from sqlalchemy import String, Integer, Float, Boolean, ForeignKey, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


class LlmModel(Base):
    __tablename__ = "llm_models"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    provider_id: Mapped[int] = mapped_column(ForeignKey("providers.id"), nullable=False, index=True)
    model_id: Mapped[str] = mapped_column(String(200), nullable=False)  # e.g. "claude-3-5-sonnet-20241022"
    display_name: Mapped[str] = mapped_column(String(200), nullable=False)
    context_length: Mapped[int] = mapped_column(Integer, nullable=True)
    max_output_tokens: Mapped[int] = mapped_column(Integer, nullable=True)
    cost_input_per_1k: Mapped[float] = mapped_column(Float, default=0.0)
    cost_output_per_1k: Mapped[float] = mapped_column(Float, default=0.0)
    training_cutoff: Mapped[str] = mapped_column(String(50), nullable=True)
    modality: Mapped[str] = mapped_column(String(50), default="text")
    supports_streaming: Mapped[bool] = mapped_column(Boolean, default=True)
    supports_function_calling: Mapped[bool] = mapped_column(Boolean, default=False)
    supports_vision: Mapped[bool] = mapped_column(Boolean, default=False)
    tags: Mapped[list] = mapped_column(JSON, default=list)  # ["featured", "free", ...]
    benchmarks: Mapped[dict] = mapped_column(JSON, default=dict)  # {"mmlu": 88.7, ...}
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    provider: Mapped["Provider"] = relationship(back_populates="models")  # noqa: F821
