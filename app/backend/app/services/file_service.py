import uuid
from pathlib import Path

from fastapi import UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import AppException
from app.models.attachment import Attachment
from app.repositories.attachment_repository import AttachmentRepository
from app.repositories.conversation_repository import ConversationRepository

settings = get_settings()

ALLOWED_EXTENSIONS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".pdf",
    ".txt",
    ".docx",
    ".csv",
    ".zip",
    ".webm",
    ".ogg",
    ".mp3",
    ".wav",
    ".m4a",
    ".mp4",
    ".mov",
}
ALLOWED_CONTENT_TYPES = {
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "application/pdf",
    "text/plain",
    "text/csv",
    "application/zip",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "audio/webm",
    "audio/ogg",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/mp4",
    "audio/x-m4a",
    "video/webm",
    "video/mp4",
    "video/quicktime",
    "application/octet-stream",
}


class FileService:
    """Secure file upload, validation, download, and deletion service."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = AttachmentRepository(db)
        self.conv_repo = ConversationRepository(db)

    def _safe_storage_path(self, stored_filename: str) -> Path:
        base_dir = Path(settings.UPLOAD_DIR).resolve()
        base_dir.mkdir(parents=True, exist_ok=True)
        target = (base_dir / stored_filename).resolve()
        if not str(target).startswith(str(base_dir)):
            raise AppException(
                message="Invalid file path",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_FILE_PATH",
            )
        return target

    async def upload(
        self,
        user_id: uuid.UUID,
        conversation_id: uuid.UUID,
        file: UploadFile,
        message_id: uuid.UUID | None = None,
    ) -> Attachment:
        if not await self.conv_repo.get_member(conversation_id, user_id):
            raise AppException(
                message="You are not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )

        original_name = Path(file.filename or "file").name
        ext = Path(original_name).suffix.lower()
        base_content_type = (file.content_type or "").split(";", 1)[0].strip().lower()
        if ext not in ALLOWED_EXTENSIONS or (base_content_type not in ALLOWED_CONTENT_TYPES):
            raise AppException(
                message="Unsupported file type",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="UNSUPPORTED_FILE_TYPE",
            )

        content = await file.read()
        if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
            raise AppException(
                message="File exceeds maximum allowed size",
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                error_code="FILE_TOO_LARGE",
            )

        stored_name = f"{uuid.uuid4()}{ext}"
        dest_path = self._safe_storage_path(stored_name)
        dest_path.write_bytes(content)

        attachment = Attachment(
            message_id=message_id,
            conversation_id=conversation_id,
            uploaded_by=user_id,
            original_filename=original_name,
            stored_filename=stored_name,
            content_type=file.content_type or "application/octet-stream",
            file_size=len(content),
            storage_path=str(dest_path),
        )
        await self.repo.create(attachment)
        await self.db.commit()
        return attachment

    async def get_for_download(self, attachment_id: uuid.UUID, user_id: uuid.UUID) -> Attachment:
        att = await self.repo.get_by_id(attachment_id)
        if not att:
            raise AppException(
                message="Attachment not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="ATTACHMENT_NOT_FOUND",
            )
        if not await self.conv_repo.get_member(att.conversation_id, user_id):
            raise AppException(
                message="Not authorized to access this attachment",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )
        return att

    async def delete_attachment(self, attachment_id: uuid.UUID, user_id: uuid.UUID) -> None:
        att = await self.repo.get_by_id(attachment_id)
        if not att:
            raise AppException(
                message="Attachment not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="ATTACHMENT_NOT_FOUND",
            )
        if att.uploaded_by != user_id:
            raise AppException(
                message="You can only delete your own attachments",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )
        path = Path(att.storage_path)
        if path.exists():
            path.unlink()
        await self.repo.delete_by_id(attachment_id)
        await self.db.commit()
