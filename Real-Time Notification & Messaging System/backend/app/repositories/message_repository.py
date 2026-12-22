import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.message import Message


class MessageRepository:
    """Data access layer for Message model."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_by_id(self, message_id: uuid.UUID) -> Message | None:
        result = await self.db.execute(select(Message).where(Message.id == message_id))
        return result.scalar_one_or_none()

    async def get_by_idempotency_key(self, key: str) -> Message | None:
        result = await self.db.execute(select(Message).where(Message.idempotency_key == key))
        return result.scalar_one_or_none()

    async def create(self, message: Message) -> Message:
        self.db.add(message)
        await self.db.flush()
        await self.db.refresh(message)
        return message

    async def list_history(
        self,
        conversation_id: uuid.UUID,
        cursor: datetime | None = None,
        limit: int = 50,
    ) -> list[Message]:
        stmt = select(Message).where(Message.conversation_id == conversation_id)
        if cursor is not None:
            stmt = stmt.where(Message.created_at < cursor)
        stmt = stmt.order_by(Message.created_at.desc()).limit(limit)
        result = await self.db.execute(stmt)
        return list(result.scalars().all())
