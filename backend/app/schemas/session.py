from datetime import datetime
from pydantic import BaseModel


class MessageOut(BaseModel):
    rating: int | None = None
    id: int
    role: str
    content: str
    model_id: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class SessionCreate(BaseModel):
    name: str = "Untitled Session"
    model_ids: list[str] = []


class SessionUpdate(BaseModel):
    workspace: dict | None = None
    name: str | None = None
    notes: str | None = None
    model_ids: list[str] | None = None


class SessionOut(BaseModel):
    id: int
    name: str
    notes: str | None
    model_ids: list[str]
    message_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SessionDetailOut(SessionOut):
    workspace: dict | None = None
    messages: list[MessageOut]


class ChatRequest(BaseModel):
    selection_id: str | None = None
    provider_slug: str | None = None
    session_id: int | None = None
    model_id: str
    messages: list[dict]  # [{"role": "user"|"assistant", "content": "..."}]
    temperature: float = 0.7
    max_tokens: int = 2048
    top_p: float = 0.95
    stream: bool = True
