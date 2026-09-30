from datetime import datetime
from pydantic import BaseModel


class TraceOut(BaseModel):
    id: int
    model_id: str
    provider_slug: str
    prompt_text: str | None
    input_tokens: int
    output_tokens: int
    latency_ms: int
    cost_usd: float
    langfuse_trace_id: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class TraceSummary(BaseModel):
    total_requests: int
    avg_latency_ms: float
    total_input_tokens: int
    total_output_tokens: int
    total_cost_usd: float


class RatingCreate(BaseModel):
    message_id: int
    score: int
    tags: list[str] = []
    notes: str | None = None
