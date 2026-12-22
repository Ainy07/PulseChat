import uuid
from unittest.mock import AsyncMock, patch

import pytest

from app.redis.presence import PresenceManager


@pytest.mark.asyncio
async def test_presence_multi_device_online_offline():
    pm = PresenceManager()
    user_id = uuid.uuid4()
    mock_redis = AsyncMock()
    mock_redis.hlen = AsyncMock(side_effect=[0, 1, 0])
    mock_redis.hset = AsyncMock()
    mock_redis.expire = AsyncMock()
    mock_redis.hdel = AsyncMock()

    with patch("app.redis.presence.get_redis_client", return_value=mock_redis):
        became_online = await pm.mark_online(user_id, "conn-1")
        assert became_online is True

        # Still has 1 connection remaining -> not offline yet
        became_offline_1 = await pm.mark_offline(user_id, "conn-1")
        assert became_offline_1 is False

        # Last connection removed -> offline
        became_offline_2 = await pm.mark_offline(user_id, "conn-2")
        assert became_offline_2 is True


@pytest.mark.asyncio
async def test_presence_typing_indicators():
    pm = PresenceManager()
    conv_id = uuid.uuid4()
    user_id = uuid.uuid4()
    mock_redis = AsyncMock()
    mock_redis.set = AsyncMock()
    mock_redis.delete = AsyncMock()

    with patch("app.redis.presence.get_redis_client", return_value=mock_redis):
        await pm.set_typing(conv_id, user_id)
        mock_redis.set.assert_awaited_once()
        await pm.clear_typing(conv_id, user_id)
        mock_redis.delete.assert_awaited_once()
