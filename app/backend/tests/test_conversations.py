import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.deps import get_current_user
from app.db.session import get_db
from app.main import app
from app.models.user import User
from app.services.conversation_service import make_direct_key


def _make_user(username: str = "alice") -> User:
    return User(
        id=uuid.uuid4(),
        username=username,
        email=f"{username}@example.com",
        password_hash="hashed",
        role="user",
        status="active",
        last_seen_visible=True,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )


def test_make_direct_key_is_deterministic():
    u1 = uuid.uuid4()
    u2 = uuid.uuid4()
    assert make_direct_key(u1, u2) == make_direct_key(u2, u1)


@pytest.mark.asyncio
async def test_create_direct_conversation_with_self_fails():
    user = _make_user()
    mock_db = AsyncMock()

    async def override_db():
        yield mock_db

    app.dependency_overrides[get_current_user] = lambda: (user, uuid.uuid4())
    app.dependency_overrides[get_db] = override_db
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/v1/conversations/direct",
                json={"recipient_id": str(user.id)},
            )
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_RECIPIENT"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_conversations_require_auth():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/conversations")
    assert response.status_code == 401
