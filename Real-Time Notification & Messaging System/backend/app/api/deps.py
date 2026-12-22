import uuid

import jwt
from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.user_repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> tuple[User, uuid.UUID]:
    """Validate JWT access token, session, and return (User, session_id)."""
    if not credentials:
        raise AppException(
            message="Authentication credentials missing",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="UNAUTHORIZED",
        )

    try:
        payload = decode_token(credentials.credentials)
    except jwt.PyJWTError as exc:
        raise AppException(
            message="Invalid or expired access token",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_TOKEN",
        ) from exc

    if payload.get("type") != "access":
        raise AppException(
            message="Invalid token type",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_TOKEN_TYPE",
        )

    user_id = uuid.UUID(payload["sub"])
    session_id = uuid.UUID(payload["sid"])

    user_repo = UserRepository(db)
    user = await user_repo.get_by_id(user_id)
    if not user or user.status != "active":
        raise AppException(
            message="User not found or inactive",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="USER_INACTIVE",
        )

    return user, session_id


async def require_admin(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
) -> tuple[User, uuid.UUID]:
    """Require the authenticated user to have admin role."""
    user, session_id = current
    if user.role != "admin":
        raise AppException(
            message="Administrator privileges required",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="ADMIN_REQUIRED",
        )
    return user, session_id
