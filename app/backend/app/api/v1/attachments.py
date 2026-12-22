import uuid

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ApiResponse
from app.services.file_service import FileService

router = APIRouter(prefix="/attachments", tags=["Attachments"])


@router.post("/upload", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    conversation_id: uuid.UUID = Form(...),
    message_id: uuid.UUID | None = Form(default=None),
    file: UploadFile = File(...),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Upload a validated file attachment to a conversation."""
    user, _ = current
    service = FileService(db)
    att = await service.upload(user.id, conversation_id, file, message_id=message_id)
    return ApiResponse(
        message="File uploaded",
        data={
            "id": str(att.id),
            "original_filename": att.original_filename,
            "content_type": att.content_type,
            "file_size": att.file_size,
        },
    )


@router.get("/{attachment_id}/download")
async def download_attachment(
    attachment_id: uuid.UUID,
    token: str | None = None,
    db: AsyncSession = Depends(get_db),
    authorization: str | None = None,
) -> FileResponse:
    """Download or preview an attachment if authorized (supports Bearer header or ?token=)."""
    import jwt
    from fastapi import Header
    from app.core.exceptions import AppException
    from app.core.security import decode_token
    from app.repositories.user_repository import UserRepository

    raw_token = token
    if not raw_token and authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization.split(" ", 1)[1].strip()
    if not raw_token:
        raise AppException("Authentication credentials missing", status.HTTP_401_UNAUTHORIZED, "UNAUTHORIZED")

    try:
        payload = decode_token(raw_token)
        if payload.get("type") != "access":
            raise AppException("Invalid token type", status.HTTP_401_UNAUTHORIZED, "INVALID_TOKEN_TYPE")
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError) as exc:
        raise AppException("Invalid or expired access token", status.HTTP_401_UNAUTHORIZED, "INVALID_TOKEN") from exc

    user = await UserRepository(db).get_by_id(user_id)
    if not user or user.status != "active":
        raise AppException("User not found or inactive", status.HTTP_401_UNAUTHORIZED, "USER_INACTIVE")

    service = FileService(db)
    att = await service.get_for_download(attachment_id, user.id)
    return FileResponse(
        path=att.storage_path,
        filename=att.original_filename,
        media_type=att.content_type,
    )


@router.delete("/{attachment_id}", response_model=ApiResponse[None])
async def delete_attachment(
    attachment_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Delete an attachment uploaded by the authenticated user."""
    user, _ = current
    service = FileService(db)
    await service.delete_attachment(attachment_id, user.id)
    return ApiResponse(message="Attachment deleted")
