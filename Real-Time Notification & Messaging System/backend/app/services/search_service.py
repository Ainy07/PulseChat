import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation, ConversationMember
from app.models.message import Message


class SearchService:
    """Authorized search across messages and conversations."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def search_messages(
        self,
        user_id: uuid.UUID,
        query: str | None = None,
        conversation_id: uuid.UUID | None = None,
        sender_id: uuid.UUID | None = None,
        message_type: str | None = None,
        from_date: datetime | None = None,
        to_date: datetime | None = None,
        cursor: datetime | None = None,
        limit: int = 50,
    ) -> list[Message]:
        member_convs = select(ConversationMember.conversation_id).where(
            ConversationMember.user_id == user_id,
            ConversationMember.left_at.is_(None),
        )
        stmt = select(Message).where(
            Message.conversation_id.in_(member_convs),
            Message.is_deleted.is_(False),
        )
        if query:
            stmt = stmt.where(Message.content.ilike(f"%{query}%"))
        if conversation_id:
            stmt = stmt.where(Message.conversation_id == conversation_id)
        if sender_id:
            stmt = stmt.where(Message.sender_id == sender_id)
        if message_type:
            stmt = stmt.where(Message.message_type == message_type)
        if from_date:
            stmt = stmt.where(Message.created_at >= from_date)
        if to_date:
            stmt = stmt.where(Message.created_at <= to_date)
        if cursor:
            stmt = stmt.where(Message.created_at < cursor)

        stmt = stmt.order_by(Message.created_at.desc()).limit(limit)
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def search_conversations(
        self, user_id: uuid.UUID, query: str, limit: int = 20
    ) -> list[Conversation]:
        stmt = (
            select(Conversation)
            .join(ConversationMember)
            .where(
                ConversationMember.user_id == user_id,
                ConversationMember.left_at.is_(None),
                Conversation.name.ilike(f"%{query}%"),
            )
            .order_by(Conversation.updated_at.desc())
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().unique().all())
