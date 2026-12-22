import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.services.notification_service import NotificationService


@pytest.mark.asyncio
async def test_notifications_require_auth():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/notifications")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_create_and_send_notification_publishes_ws_event():
    mock_db = AsyncMock()
    service = NotificationService(mock_db)
    user_id = uuid.uuid4()

    async def fake_create(notif):
        notif.id = uuid.uuid4()
        notif.created_at = datetime.now(UTC)
        notif.is_read = False
        return notif

    service.repo.create = AsyncMock(side_effect=fake_create)

    with patch("app.services.notification_service.pubsub_manager.publish_to_users", new_callable=AsyncMock) as mock_pub:
        notif = await service.create_and_send(
            user_id=user_id,
            notification_type="NEW_MESSAGE",
            title="New message",
            body="Hello!",
        )
        assert notif.title == "New message"
        mock_pub.assert_awaited_once()
        args = mock_pub.call_args[0]
        assert args[0] == [user_id]
        assert args[1] == "notification.new"
