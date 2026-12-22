import uuid
from datetime import UTC, datetime

from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.notification import Notification
from app.redis.pubsub import pubsub_manager
from app.repositories.notification_repository import NotificationRepository
from app.schemas.notification import NotificationResponse


class NotificationService:
    """Business logic for persistent and real-time notifications."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = NotificationRepository(db)

    async def create_and_send(
        self,
        user_id: uuid.UUID,
        notification_type: str,
        title: str,
        body: str,
        reference_id: uuid.UUID | None = None,
    ) -> Notification:
        notif = Notification(
            user_id=user_id,
            notification_type=notification_type,
            title=title,
            body=body,
            reference_id=reference_id,
        )
        await self.repo.create(notif)
        await self.db.commit()
        serialized = NotificationResponse.model_validate(notif).model_dump(mode="json")
        await pubsub_manager.publish_to_users([user_id], "notification.new", serialized)
        return notif

    async def list_notifications(
        self, user_id: uuid.UUID, limit: int = 50, offset: int = 0
    ) -> list[Notification]:
        return await self.repo.list_for_user(user_id, limit=limit, offset=offset)

    async def get_unread_count(self, user_id: uuid.UUID) -> int:
        return await self.repo.unread_count(user_id)

    async def mark_as_read(self, notification_id: uuid.UUID, user_id: uuid.UUID) -> Notification:
        notif = await self.repo.get_by_id(notification_id)
        if not notif or notif.user_id != user_id:
            raise AppException(
                message="Notification not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="NOTIFICATION_NOT_FOUND",
            )
        if not notif.is_read:
            notif.is_read = True
            notif.read_at = datetime.now(UTC)
            await self.db.commit()
            await self.db.refresh(notif)
        return notif

    async def mark_all_as_read(self, user_id: uuid.UUID) -> None:
        await self.repo.mark_all_read(user_id)
        await self.db.commit()

    async def delete_notification(self, notification_id: uuid.UUID, user_id: uuid.UUID) -> None:
        notif = await self.repo.get_by_id(notification_id)
        if not notif or notif.user_id != user_id:
            raise AppException(
                message="Notification not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="NOTIFICATION_NOT_FOUND",
            )
        await self.repo.delete_by_id(notification_id, user_id)
        await self.db.commit()
