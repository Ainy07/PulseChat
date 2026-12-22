import uuid

from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import UpdateProfileRequest


class UserService:
    """Business logic for user profiles, search, and blocking."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.user_repo = UserRepository(db)

    async def update_profile(self, user: User, payload: UpdateProfileRequest) -> User:
        if payload.full_name is not None:
            user.full_name = payload.full_name
        if payload.avatar_url is not None:
            user.avatar_url = payload.avatar_url
        if payload.last_seen_visible is not None:
            user.last_seen_visible = payload.last_seen_visible
        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def search_users(self, query: str, current_user_id: uuid.UUID) -> list[User]:
        return await self.user_repo.search(query=query, exclude_user_id=current_user_id)

    async def block_user(self, current_user_id: uuid.UUID, target_user_id: uuid.UUID) -> None:
        if current_user_id == target_user_id:
            raise AppException(
                message="You cannot block yourself",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="CANNOT_BLOCK_SELF",
            )
        target = await self.user_repo.get_by_id(target_user_id)
        if not target:
            raise AppException(
                message="User not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
            )
        if not await self.user_repo.is_blocked(current_user_id, target_user_id):
            await self.user_repo.block_user(current_user_id, target_user_id)
            await self.db.commit()

    async def unblock_user(self, current_user_id: uuid.UUID, target_user_id: uuid.UUID) -> None:
        await self.user_repo.unblock_user(current_user_id, target_user_id)
        await self.db.commit()
