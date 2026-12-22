import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class DirectConversationCreate(BaseModel):
    recipient_id: uuid.UUID


class GroupConversationCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    member_ids: list[uuid.UUID] = Field(default_factory=list)


class GroupConversationUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    is_archived: bool | None = None


class AddMembersRequest(BaseModel):
    user_ids: list[uuid.UUID] = Field(min_length=1)


class UpdateMemberRoleRequest(BaseModel):
    role: str = Field(pattern=r"^(admin|member)$")


class ConversationMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    role: str
    joined_at: datetime
    left_at: datetime | None = None


class ConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    type: str
    name: str | None = None
    description: str | None = None
    created_by: uuid.UUID | None = None
    is_archived: bool
    created_at: datetime
    updated_at: datetime
    members: list[ConversationMemberResponse] = Field(default_factory=list)
