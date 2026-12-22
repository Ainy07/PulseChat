import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.message import Message
from app.models.receipt import MessageReceipt


class ReceiptRepository:
    """Data access layer for MessageReceipt model."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_receipt(self, message_id: uuid.UUID, user_id: uuid.UUID) -> MessageReceipt | None:
        stmt = select(MessageReceipt).where(
            MessageReceipt.message_id == message_id,
            MessageReceipt.user_id == user_id,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def upsert_status(
        self, message_id: uuid.UUID, user_id: uuid.UUID, new_status: str
    ) -> MessageReceipt:
        receipt = await self.get_receipt(message_id, user_id)
        now = datetime.now(UTC)
        if not receipt:
            receipt = MessageReceipt(
                message_id=message_id,
                user_id=user_id,
                status=new_status,
                delivered_at=now if new_status in ("DELIVERED", "READ") else None,
                read_at=now if new_status == "READ" else None,
            )
            self.db.add(receipt)
        else:
            if new_status == "DELIVERED" and receipt.status == "SENT":
                receipt.status = "DELIVERED"
                receipt.delivered_at = now
            elif new_status == "READ" and receipt.status != "READ":
                receipt.status = "READ"
                receipt.delivered_at = receipt.delivered_at or now
                receipt.read_at = now
        await self.db.flush()
        return receipt

    async def count_unread_in_conversation(
        self, conversation_id: uuid.UUID, user_id: uuid.UUID
    ) -> int:
        stmt = (
            select(func.count(Message.id))
            .outerjoin(
                MessageReceipt,
                (MessageReceipt.message_id == Message.id) & (MessageReceipt.user_id == user_id),
            )
            .where(
                Message.conversation_id == conversation_id,
                Message.sender_id != user_id,
                Message.is_deleted.is_(False),
                (MessageReceipt.status.is_(None)) | (MessageReceipt.status != "READ"),
            )
        )
        result = await self.db.execute(stmt)
        return int(result.scalar_one() or 0)
