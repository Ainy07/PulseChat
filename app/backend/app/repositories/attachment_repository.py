import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.attachment import Attachment


class AttachmentRepository:
    """Data access layer for Attachment model."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(self, attachment: Attachment) -> Attachment:
        self.db.add(attachment)
        await self.db.flush()
        await self.db.refresh(attachment)
        return attachment

    async def get_by_id(self, attachment_id: uuid.UUID) -> Attachment | None:
        result = await self.db.execute(select(Attachment).where(Attachment.id == attachment_id))
        return result.scalar_one_or_none()

    async def delete_by_id(self, attachment_id: uuid.UUID) -> None:
        await self.db.execute(delete(Attachment).where(Attachment.id == attachment_id))
