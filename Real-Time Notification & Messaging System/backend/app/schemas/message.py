import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MessageCreate(BaseModel):
    conversation_id: uuid.UUID
    content: str = Field(min_length=1, max_length=10000)
    idempotency_key: str = Field(min_length=1, max_length=100)
    reply_to_id: uuid.UUID | None = None
    message_type: str = Field(default="text", pattern=r"^(text|file|system)$")


class MessageUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=10000)


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    sender_id: uuid.UUID
    reply_to_id: uuid.UUID | None = None
    idempotency_key: str
    message_type: str
    content: str
    is_edited: bool
    is_deleted: bool
    created_at: datetime
    updated_at: datetime


class PaginatedMessagesResponse(BaseModel):
    items: list[MessageResponse]
    next_cursor: datetime | None = None
