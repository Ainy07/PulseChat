import asyncio
import json
import uuid

import redis.asyncio as aioredis

from app.core.logging import get_logger
from app.redis.client import get_redis_client
from app.ws.manager import ws_manager

logger = get_logger(__name__)

INSTANCE_ID = str(uuid.uuid4())
GLOBAL_WS_CHANNEL = "ws:broadcast"


class RedisPubSubManager:
    """Distributed WebSocket event publisher and subscriber using Redis Pub/Sub."""

    def __init__(self) -> None:
        self._listener_task: asyncio.Task | None = None
        self._pubsub: aioredis.client.PubSub | None = None

    async def publish_to_users(
        self,
        user_ids: list[uuid.UUID],
        event: str,
        data: dict,
    ) -> None:
        """Publish an event to Redis so all backend instances can deliver it."""
        message = json.dumps(
            {
                "origin_instance": INSTANCE_ID,
                "target_user_ids": [str(uid) for uid in user_ids],
                "event": event,
                "data": data,
            }
        )
        try:
            redis_client = get_redis_client()
            await redis_client.publish(GLOBAL_WS_CHANNEL, message)
        except Exception as exc:
            logger.error("redis_publish_failed", ws_event=event, error=str(exc))
            # Fallback to local delivery if Redis is temporarily unavailable
            await ws_manager.broadcast_to_users(user_ids, {"event": event, "data": data})

    async def handle_pubsub_message(self, raw_data: str) -> None:
        """Deserialize a Redis Pub/Sub message and deliver to local WebSocket connections."""
        try:
            payload = json.loads(raw_data)
            target_ids = [uuid.UUID(uid) for uid in payload.get("target_user_ids", [])]
            ws_payload = {"event": payload["event"], "data": payload["data"]}
            await ws_manager.broadcast_to_users(target_ids, ws_payload)
        except Exception as exc:
            logger.error("redis_pubsub_handle_error", error=str(exc))

    async def _listen(self) -> None:
        try:
            redis_client = get_redis_client()
            self._pubsub = redis_client.pubsub()
            await self._pubsub.subscribe(GLOBAL_WS_CHANNEL)
            logger.info("redis_pubsub_subscribed", channel=GLOBAL_WS_CHANNEL, instance_id=INSTANCE_ID)
            async for message in self._pubsub.listen():
                if message["type"] == "message":
                    await self.handle_pubsub_message(message["data"])
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            logger.error("redis_pubsub_listener_error", error=str(exc))

    async def start(self) -> None:
        """Start the background Redis Pub/Sub listener."""
        if self._listener_task is None:
            self._listener_task = asyncio.create_task(self._listen())

    async def stop(self) -> None:
        """Stop the background Redis Pub/Sub listener."""
        if self._listener_task is not None:
            self._listener_task.cancel()
            try:
                await self._listener_task
            except asyncio.CancelledError:
                pass
            self._listener_task = None
        if self._pubsub is not None:
            await self._pubsub.unsubscribe(GLOBAL_WS_CHANNEL)
            await self._pubsub.aclose()
            self._pubsub = None


pubsub_manager = RedisPubSubManager()
