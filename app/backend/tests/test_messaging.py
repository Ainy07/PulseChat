import uuid
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from starlette.websockets import WebSocketDisconnect

from app.main import app
from app.ws.manager import ConnectionManager


@pytest.mark.asyncio
async def test_connection_manager_multi_device():
    manager = ConnectionManager()
    user_id = uuid.uuid4()
    ws1 = AsyncMock()
    ws2 = AsyncMock()

    c1 = await manager.connect(user_id, ws1)
    c2 = await manager.connect(user_id, ws2)
    assert manager.is_user_connected(user_id) is True
    assert manager.active_connection_count() == 2

    await manager.send_to_user(user_id, {"event": "message.new", "data": {"text": "hi"}})
    ws1.send_json.assert_awaited_once()
    ws2.send_json.assert_awaited_once()

    manager.disconnect(user_id, c1)
    assert manager.is_user_connected(user_id) is True
    manager.disconnect(user_id, c2)
    assert manager.is_user_connected(user_id) is False


def test_websocket_rejects_invalid_token():
    client = TestClient(app)
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/ws?token=invalid-jwt"):
            pass


@pytest.mark.asyncio
async def test_message_history_requires_auth():
    conv_id = uuid.uuid4()
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get(f"/api/v1/conversations/{conv_id}/messages")
    assert response.status_code == 401
