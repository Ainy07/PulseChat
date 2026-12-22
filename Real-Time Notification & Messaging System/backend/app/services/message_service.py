import uuid
from datetime import datetime

from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.message import Message
from app.repositories.conversation_repository import ConversationRepository
from app.repositories.message_repository import MessageRepository
from app.schemas.message import MessageCreate, MessageUpdate


class MessageService:
    """Business logic for sending, editing, deleting, and paginating messages."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.msg_repo = MessageRepository(db)
        self.conv_repo = ConversationRepository(db)

    async def send_message(self, sender_id: uuid.UUID, payload: MessageCreate) -> tuple[Message, list[uuid.UUID]]:
        """Persist a message with idempotency and return (Message, recipient_user_ids)."""
        member = await self.conv_repo.get_member(payload.conversation_id, sender_id)
        if not member:
            raise AppException(
                message="You are not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )

        existing = await self.msg_repo.get_by_idempotency_key(payload.idempotency_key)
        conv = await self.conv_repo.get_by_id(payload.conversation_id)
        member_ids = [m.user_id for m in conv.members if m.left_at is None] if conv else []
        if existing:
            return existing, member_ids

        msg = Message(
            conversation_id=payload.conversation_id,
            sender_id=sender_id,
            reply_to_id=payload.reply_to_id,
            idempotency_key=payload.idempotency_key,
            message_type=payload.message_type,
            content=payload.content,
        )
        await self.msg_repo.create(msg)
        await self.db.commit()
        return msg, member_ids

    async def get_history(
        self,
        conversation_id: uuid.UUID,
        user_id: uuid.UUID,
        cursor: datetime | None = None,
        limit: int = 50,
    ) -> list[Message]:
        member = await self.conv_repo.get_member(conversation_id, user_id)
        if not member:
            raise AppException(
                message="You are not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )
        return await self.msg_repo.list_history(conversation_id, cursor=cursor, limit=limit)

    async def edit_message(
        self, message_id: uuid.UUID, user_id: uuid.UUID, payload: MessageUpdate
    ) -> Message:
        msg = await self.msg_repo.get_by_id(message_id)
        if not msg or msg.is_deleted:
            raise AppException(
                message="Message not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="MESSAGE_NOT_FOUND",
            )
        if msg.sender_id != user_id:
            raise AppException(
                message="You can only edit your own messages",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )
        msg.content = payload.content
        msg.is_edited = True
        await self.db.commit()
        await self.db.refresh(msg)
        return msg

    async def delete_message(self, message_id: uuid.UUID, user_id: uuid.UUID) -> Message:
        msg = await self.msg_repo.get_by_id(message_id)
        if not msg or msg.is_deleted:
            raise AppException(
                message="Message not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="MESSAGE_NOT_FOUND",
            )
        if msg.sender_id != user_id:
            raise AppException(
                message="You can only delete your own messages",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )
        msg.is_deleted = True
        msg.content = "[deleted]"
        await self.db.commit()
        await self.db.refresh(msg)
        return msg
