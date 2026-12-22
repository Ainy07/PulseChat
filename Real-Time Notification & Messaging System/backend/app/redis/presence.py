import time
import uuid

from app.core.logging import get_logger
from app.redis.client import get_redis_client

logger = get_logger(__name__)

PRESENCE_TTL_SECONDS = 60
TYPING_TTL_SECONDS = 5


class PresenceManager:
    """Redis-backed multi-device presence and typing indicator manager."""

    @staticmethod
    def _presence_key(user_id: uuid.UUID) -> str:
        return f"presence:user:{user_id}:conns"

    @staticmethod
    def _typing_key(conversation_id: uuid.UUID, user_id: uuid.UUID) -> str:
        return f"typing:conv:{conversation_id}:user:{user_id}"

    async def mark_online(self, user_id: uuid.UUID, conn_id: str) -> bool:
        """Register a device connection. Returns True if user transitioned offline -> online."""
        try:
            redis = get_redis_client()
            key = self._presence_key(user_id)
            prev_count = await redis.hlen(key)
            await redis.hset(key, conn_id, str(int(time.time())))
            await redis.expire(key, PRESENCE_TTL_SECONDS)
            return prev_count == 0
        except Exception as exc:
            logger.error("presence_mark_online_error", user_id=str(user_id), error=str(exc))
            return False

    async def heartbeat(self, user_id: uuid.UUID, conn_id: str) -> None:
        """Refresh TTL for an active device connection."""
        try:
            redis = get_redis_client()
            key = self._presence_key(user_id)
            await redis.hset(key, conn_id, str(int(time.time())))
            await redis.expire(key, PRESENCE_TTL_SECONDS)
        except Exception as exc:
            logger.error("presence_heartbeat_error", user_id=str(user_id), error=str(exc))

    async def mark_offline(self, user_id: uuid.UUID, conn_id: str) -> bool:
        """Remove a device connection. Returns True if no active connections remain."""
        try:
            redis = get_redis_client()
            key = self._presence_key(user_id)
            await redis.hdel(key, conn_id)
            remaining = await redis.hlen(key)
            return remaining == 0
        except Exception as exc:
            logger.error("presence_mark_offline_error", user_id=str(user_id), error=str(exc))
            return False

    async def is_online(self, user_id: uuid.UUID) -> bool:
        """Return True if the user has at least one active connection in Redis."""
        try:
            redis = get_redis_client()
            return (await redis.hlen(self._presence_key(user_id))) > 0
        except Exception as exc:
            logger.error("presence_is_online_error", user_id=str(user_id), error=str(exc))
            return False

    async def set_typing(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> None:
        """Set a short-lived typing indicator in Redis."""
        try:
            redis = get_redis_client()
            await redis.set(self._typing_key(conversation_id, user_id), "1", ex=TYPING_TTL_SECONDS)
        except Exception as exc:
            logger.error("presence_set_typing_error", user_id=str(user_id), error=str(exc))

    async def clear_typing(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> None:
        """Clear a typing indicator in Redis."""
        try:
            redis = get_redis_client()
            await redis.delete(self._typing_key(conversation_id, user_id))
        except Exception as exc:
            logger.error("presence_clear_typing_error", user_id=str(user_id), error=str(exc))


presence_manager = PresenceManager()
