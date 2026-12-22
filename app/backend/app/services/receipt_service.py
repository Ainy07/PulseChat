import uuid

from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.receipt import MessageReceipt
from app.repositories.conversation_repository import ConversationRepository
from app.repositories.message_repository import MessageRepository
from app.repositories.receipt_repository import ReceiptRepository


class ReceiptService:
    """Business logic for message delivery and read receipts."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.receipt_repo = ReceiptRepository(db)
        self.msg_repo = MessageRepository(db)
        self.conv_repo = ConversationRepository(db)

    async def mark_delivered(
        self, message_id: uuid.UUID, recipient_id: uuid.UUID
    ) -> tuple[MessageReceipt, uuid.UUID]:
        msg = await self.msg_repo.get_by_id(message_id)
        if not msg:
            raise AppException(
                message="Message not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="MESSAGE_NOT_FOUND",
            )
        member = await self.conv_repo.get_member(msg.conversation_id, recipient_id)
        if not member:
            raise AppException(
                message="Not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )
        receipt = await self.receipt_repo.upsert_status(message_id, recipient_id, "DELIVERED")
        await self.db.commit()
        return receipt, msg.sender_id

    async def mark_read(
        self, message_id: uuid.UUID, reader_id: uuid.UUID
    ) -> tuple[MessageReceipt, uuid.UUID]:
        msg = await self.msg_repo.get_by_id(message_id)
        if not msg:
            raise AppException(
                message="Message not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="MESSAGE_NOT_FOUND",
            )
        member = await self.conv_repo.get_member(msg.conversation_id, reader_id)
        if not member:
            raise AppException(
                message="Not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )
        receipt = await self.receipt_repo.upsert_status(message_id, reader_id, "READ")
        await self.db.commit()
        return receipt, msg.sender_id

    async def get_unread_count(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> int:
        member = await self.conv_repo.get_member(conversation_id, user_id)
        if not member:
            raise AppException(
                message="Not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )
        return await self.receipt_repo.count_unread_in_conversation(conversation_id, user_id)
