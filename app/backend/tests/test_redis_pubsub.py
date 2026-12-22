import json
import uuid
from unittest.mock import AsyncMock, patch

import pytest

from app.redis.pubsub import RedisPubSubManager
from app.ws.manager import ws_manager


@pytest.mark.asyncio
async def test_pubsub_publish_and_handle_message():
    manager = RedisPubSubManager()
    user_b = uuid.uuid4()
    ws_b = AsyncMock()
    conn_id = await ws_manager.connect(user_b, ws_b)

    try:
        mock_redis = AsyncMock()
        mock_redis.publish = AsyncMock(return_value=1)

        with patch("app.redis.pubsub.get_redis_client", return_value=mock_redis):
            await manager.publish_to_users([user_b], "message.new", {"content": "hello"})

        mock_redis.publish.assert_awaited_once()
        _, published_json = mock_redis.publish.call_args[0]
        await manager.handle_pubsub_message(published_json)

        ws_b.send_json.assert_awaited_once_with(
            {"event": "message.new", "data": {"content": "hello"}}
        )
    finally:
        ws_manager.disconnect(user_b, conn_id)


@pytest.mark.asyncio
async def test_pubsub_falls_back_to_local_when_redis_fails():
    manager = RedisPubSubManager()
    user_b = uuid.uuid4()
    ws_b = AsyncMock()
    conn_id = await ws_manager.connect(user_b, ws_b)

    try:
        mock_redis = AsyncMock()
        mock_redis.publish = AsyncMock(side_effect=RuntimeError("redis unavailable"))

        with patch("app.redis.pubsub.get_redis_client", return_value=mock_redis):
            await manager.publish_to_users([user_b], "message.new", {"content": "fallback"})

        ws_b.send_json.assert_awaited_once_with(
            {"event": "message.new", "data": {"content": "fallback"}}
        )
    finally:
        ws_manager.disconnect(user_b, conn_id)
