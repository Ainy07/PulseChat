import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.common import ApiResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=ApiResponse[TokenResponse], status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[TokenResponse]:
    """Register a new user account and auto-login with a JWT access token."""
    service = AuthService(db)
    token = await service.register(payload)
    return ApiResponse(message="User registered successfully", data=token)


@router.post("/login", response_model=ApiResponse[TokenResponse])
async def login(
    payload: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[TokenResponse]:
    """Authenticate user and issue a single long-lived JWT access token."""
    service = AuthService(db)
    token = await service.login(payload)
    return ApiResponse(message="Login successful", data=token)


@router.post("/logout", response_model=ApiResponse[None])
async def logout() -> ApiResponse[None]:
    """Logout current user (client discards JWT)."""
    return ApiResponse(message="Logged out successfully")


@router.post("/change-password", response_model=ApiResponse[None])
async def change_password(
    payload: ChangePasswordRequest,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Change the authenticated user's password."""
    user, _ = current
    service = AuthService(db)
    await service.change_password(user, payload)
    return ApiResponse(message="Password changed successfully")
