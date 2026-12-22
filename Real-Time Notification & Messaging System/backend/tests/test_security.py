import uuid
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.deps import get_current_user
from app.main import app
from app.models.user import User


@pytest.mark.asyncio
async def test_admin_stats_rejects_non_admin_user():
    regular_user = User(
        id=uuid.uuid4(),
        username="regular",
        email="regular@example.com",
        password_hash="hashed",
        role="user",
        status="active",
        last_seen_visible=True,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    app.dependency_overrides[get_current_user] = lambda: (regular_user, uuid.uuid4())
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/admin/stats")
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "ADMIN_REQUIRED"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_invalid_jwt_rejected():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get(
            "/api/v1/users/me",
            headers={"Authorization": "Bearer invalid.jwt.token"},
        )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
