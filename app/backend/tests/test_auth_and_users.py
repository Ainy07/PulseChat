import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.deps import get_current_user
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.session import get_db
from app.main import app
from app.models.user import User


def test_argon2_password_hashing():
    raw = "SuperSecret123!"
    hashed = hash_password(raw)
    assert hashed != raw
    assert hashed.startswith("$argon2")
    assert verify_password(raw, hashed) is True
    assert verify_password("wrong-password", hashed) is False


def test_jwt_access_and_refresh_tokens():
    user_id = uuid.uuid4()
    session_id = uuid.uuid4()
    access = create_access_token(user_id, "user", session_id)
    decoded_access = decode_token(access)
    assert decoded_access["sub"] == str(user_id)
    assert decoded_access["sid"] == str(session_id)
    assert decoded_access["type"] == "access"

    refresh, exp = create_refresh_token(user_id, session_id)
    decoded_refresh = decode_token(refresh)
    assert decoded_refresh["sub"] == str(user_id)
    assert decoded_refresh["type"] == "refresh"
    assert exp > datetime.now(UTC)
    assert len(hash_token(refresh)) == 64


@pytest.mark.asyncio
async def test_users_me_requires_authentication():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/users/me")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
async def test_users_me_returns_authenticated_user():
    user_id = uuid.uuid4()
    session_id = uuid.uuid4()
    fake_user = User(
        id=user_id,
        username="alice",
        email="alice@example.com",
        password_hash="hashed",
        full_name="Alice",
        role="user",
        status="active",
        last_seen_visible=True,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )

    app.dependency_overrides[get_current_user] = lambda: (fake_user, session_id)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/users/me")
        assert response.status_code == 200
        data = response.json()["data"]
        assert data["username"] == "alice"
        assert data["email"] == "alice@example.com"
        assert "password_hash" not in data
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_block_self_returns_400():
    user_id = uuid.uuid4()
    session_id = uuid.uuid4()
    fake_user = User(
        id=user_id,
        username="bob",
        email="bob@example.com",
        password_hash="hashed",
        role="user",
        status="active",
        last_seen_visible=True,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    mock_db = AsyncMock()

    async def override_db():
        yield mock_db

    app.dependency_overrides[get_current_user] = lambda: (fake_user, session_id)
    app.dependency_overrides[get_db] = override_db
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(f"/api/v1/users/{user_id}/block")
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "CANNOT_BLOCK_SELF"
    finally:
        app.dependency_overrides.clear()
