import re
import uuid

from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.user import UserPrivate


class AuthService:
    """Business logic for authentication, sessions, and token lifecycle."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.user_repo = UserRepository(db)

    async def register(self, payload: RegisterRequest) -> TokenResponse:
        email = payload.email.lower()
        if await self.user_repo.get_by_email(email):
            raise AppException(
                message="Email is already registered",
                status_code=status.HTTP_409_CONFLICT,
                error_code="EMAIL_EXISTS",
            )

        base_username = re.sub(r"[^a-zA-Z0-9_]", "_", email.split("@")[0]).strip("_") or "user"
        base_username = base_username[:40]
        username = base_username
        while await self.user_repo.get_by_username(username):
            username = f"{base_username}_{uuid.uuid4().hex[:6]}"

        user = User(
            username=username,
            email=email,
            password_hash=hash_password(payload.password),
        )
        await self.user_repo.create(user)
        await self.db.commit()
        await self.db.refresh(user)
        access_token = create_access_token(user.id, user.role, uuid.uuid4())
        return TokenResponse(access_token=access_token, user=UserPrivate.model_validate(user))

    async def login(self, payload: LoginRequest) -> TokenResponse:
        user = await self.user_repo.get_by_email(payload.email)
        if not user or not verify_password(payload.password, user.password_hash):
            raise AppException(
                message="Invalid email or password",
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_CREDENTIALS",
            )
        if user.status != "active":
            raise AppException(
                message="Account is not active",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="ACCOUNT_INACTIVE",
            )

        access_token = create_access_token(user.id, user.role, uuid.uuid4())
        return TokenResponse(access_token=access_token, user=UserPrivate.model_validate(user))

    async def change_password(self, user: User, payload: ChangePasswordRequest) -> None:
        if not verify_password(payload.current_password, user.password_hash):
            raise AppException(
                message="Current password is incorrect",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_PASSWORD",
            )
        user.password_hash = hash_password(payload.new_password)
        await self.db.commit()
