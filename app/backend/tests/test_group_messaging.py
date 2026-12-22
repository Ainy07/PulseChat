import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.deps import get_current_user
from app.db.session import get_db
from app.main import app
from app.models.conversation import Conversation, ConversationMember
from app.models.user import User


def _make_user(username: str = "admin") -> User:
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


@pytest.mark.asyncio
async def test_list_group_members_returns_active_members():
    user = _make_user()
    conv_id = uuid.uuid4()
    active_member = ConversationMember(
        id=uuid.uuid4(),
        conversation_id=conv_id,
        user_id=user.id,
        role="admin",
        joined_at=datetime.now(UTC),
        left_at=None,
    )
    left_member = ConversationMember(
        id=uuid.uuid4(),
        conversation_id=conv_id,
        user_id=uuid.uuid4(),
        role="member",
        joined_at=datetime.now(UTC),
        left_at=datetime.now(UTC),
    )
    conv = Conversation(
        id=conv_id,
        type="group",
        name="Engineering",
        created_by=user.id,
        is_archived=False,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
        members=[active_member, left_member],
    )

    mock_db = AsyncMock()

    async def override_db():
        yield mock_db

    app.dependency_overrides[get_current_user] = lambda: (user, uuid.uuid4())
    app.dependency_overrides[get_db] = override_db

    from app.services.conversation_service import ConversationService

    orig_get = ConversationService.get_conversation
    ConversationService.get_conversation = AsyncMock(return_value=conv)  # type: ignore[method-assign]
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get(f"/api/v1/conversations/{conv_id}/members")
        assert response.status_code == 200
        data = response.json()["data"]
        assert len(data) == 1
        assert data[0]["user_id"] == str(user.id)
        assert data[0]["role"] == "admin"
    finally:
        ConversationService.get_conversation = orig_get  # type: ignore[method-assign]
        app.dependency_overrides.clear()
