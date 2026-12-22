import uuid
from datetime import UTC, datetime

from fastapi import status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.redis.presence import presence_manager
from app.repositories.user_repository import UserRepository


class PresenceResponse(BaseModel):
    user_id: uuid.UUID
    is_online: bool
    last_seen_at: datetime | None = None


class PresenceService:
    """Service for querying and updating user presence with privacy controls."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.user_repo = UserRepository(db)

    async def get_presence(self, target_user_id: uuid.UUID) -> PresenceResponse:
        user = await self.user_repo.get_by_id(target_user_id)
        if not user:
            raise AppException(
                message="User not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
            )
        online = await presence_manager.is_online(target_user_id)
        last_seen = user.last_seen_at if user.last_seen_visible else None
        return PresenceResponse(
            user_id=target_user_id,
            is_online=online,
            last_seen_at=last_seen,
        )

    async def update_last_seen(self, user_id: uuid.UUID) -> None:
        user = await self.user_repo.get_by_id(user_id)
        if user:
            user.last_seen_at = datetime.now(UTC)
            await self.db.commit()
