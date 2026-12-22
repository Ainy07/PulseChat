import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.user import UpdateProfileRequest, UserPrivate, UserPublic
from app.services.presence_service import PresenceResponse, PresenceService
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=ApiResponse[list[dict]])
async def list_users(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[dict]]:
    """List all other active users with their real-time online status."""
    from sqlalchemy import select
    from app.redis.presence import presence_manager

    me, _ = current
    result = await db.execute(
        select(User).where(User.id != me.id, User.status == "active").order_by(User.username)
    )
    users = result.scalars().all()
    data = []
    for u in users:
        is_online = await presence_manager.is_online(u.id)
        data.append(
            {
                "id": str(u.id),
                "username": u.username,
                "full_name": u.full_name,
                "is_online": is_online,
            }
        )
    return ApiResponse(data=data)


@router.get("/me", response_model=ApiResponse[UserPrivate])
async def get_me(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
) -> ApiResponse[UserPrivate]:
    """Get the authenticated user's profile."""
    user, _ = current
    return ApiResponse(data=UserPrivate.model_validate(user))


@router.patch("/me", response_model=ApiResponse[UserPrivate])
async def update_me(
    payload: UpdateProfileRequest,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[UserPrivate]:
    """Update the authenticated user's profile."""
    user, _ = current
    service = UserService(db)
    updated = await service.update_profile(user, payload)
    return ApiResponse(message="Profile updated", data=UserPrivate.model_validate(updated))


@router.get("/search", response_model=ApiResponse[list[UserPublic]])
async def search_users(
    q: str = Query(min_length=1, max_length=50),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[UserPublic]]:
    """Search active users by username or full name."""
    user, _ = current
    service = UserService(db)
    users = await service.search_users(q, user.id)
    return ApiResponse(data=[UserPublic.model_validate(u) for u in users])


@router.post("/{user_id}/block", response_model=ApiResponse[None])
async def block_user(
    user_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Block another user."""
    user, _ = current
    service = UserService(db)
    await service.block_user(user.id, user_id)
    return ApiResponse(message="User blocked")


@router.delete("/{user_id}/block", response_model=ApiResponse[None])
async def unblock_user(
    user_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Unblock a previously blocked user."""
    user, _ = current
    service = UserService(db)
    await service.unblock_user(user.id, user_id)
    return ApiResponse(message="User unblocked")


@router.get("/{user_id}/presence", response_model=ApiResponse[PresenceResponse])
async def get_user_presence(
    user_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[PresenceResponse]:
    """Get online status and privacy-filtered last_seen_at for a user."""
    service = PresenceService(db)
    presence = await service.get_presence(user_id)
    return ApiResponse(data=presence)


@router.get("/{user_id}", response_model=ApiResponse[UserPublic])
async def get_user_by_id(
    user_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[UserPublic]:
    """Get public profile info for a user by ID."""
    from app.repositories.user_repository import UserRepository
    from app.core.exceptions import AppException
    from fastapi import status

    target = await UserRepository(db).get_by_id(user_id)
    if not target:
        raise AppException(
            message="User not found",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="USER_NOT_FOUND",
        )
    return ApiResponse(data=UserPublic.model_validate(target))
