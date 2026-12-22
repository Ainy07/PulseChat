import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    notification_type: str
    title: str
    body: str
    reference_id: uuid.UUID | None = None
    is_read: bool
    created_at: datetime
    read_at: datetime | None = None
