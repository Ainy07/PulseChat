import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.notification import NotificationResponse
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=ApiResponse[list[NotificationResponse]])
async def list_notifications(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[NotificationResponse]]:
    """List paginated notifications for the authenticated user."""
    user, _ = current
    service = NotificationService(db)
    items = await service.list_notifications(user.id, limit=limit, offset=offset)
    return ApiResponse(data=[NotificationResponse.model_validate(n) for n in items])


@router.get("/unread-count", response_model=ApiResponse[dict])
async def get_unread_notification_count(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Get unread notification count."""
    user, _ = current
    service = NotificationService(db)
    count = await service.get_unread_count(user.id)
    return ApiResponse(data={"unread_count": count})


@router.patch("/{notification_id}/read", response_model=ApiResponse[NotificationResponse])
async def mark_notification_read(
    notification_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[NotificationResponse]:
    """Mark a single notification as read."""
    user, _ = current
    service = NotificationService(db)
    notif = await service.mark_as_read(notification_id, user.id)
    return ApiResponse(message="Notification marked as read", data=NotificationResponse.model_validate(notif))


@router.post("/read-all", response_model=ApiResponse[None])
async def mark_all_notifications_read(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Mark all notifications as read."""
    user, _ = current
    service = NotificationService(db)
    await service.mark_all_as_read(user.id)
    return ApiResponse(message="All notifications marked as read")


@router.delete("/{notification_id}", response_model=ApiResponse[None])
async def delete_notification(
    notification_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Delete a notification."""
    user, _ = current
    service = NotificationService(db)
    await service.delete_notification(notification_id, user.id)
    return ApiResponse(message="Notification deleted")
