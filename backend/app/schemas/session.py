from datetime import datetime
from pydantic import BaseModel


class MessageOut(BaseModel):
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
    messages: list[MessageOut]


class ChatRequest(BaseModel):
    session_id: int | None = None
    model_id: str
    messages: list[dict]  # [{"role": "user"|"assistant", "content": "..."}]
    temperature: float = 0.7
    max_tokens: int = 2048
    top_p: float = 0.95
    stream: bool = True
