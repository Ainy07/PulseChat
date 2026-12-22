import uuid
from collections import defaultdict

from fastapi import WebSocket

from app.core.logging import get_logger

logger = get_logger(__name__)


class ConnectionManager:
    """In-memory WebSocket connection registry per user (multi-device aware)."""

    def __init__(self) -> None:
        self._connections: dict[uuid.UUID, dict[str, WebSocket]] = defaultdict(dict)

    async def connect(self, user_id: uuid.UUID, websocket: WebSocket) -> str:
        await websocket.accept()
        conn_id = str(uuid.uuid4())
        self._connections[user_id][conn_id] = websocket
        logger.info("ws_connected", user_id=str(user_id), connection_id=conn_id)
        return conn_id

    def disconnect(self, user_id: uuid.UUID, conn_id: str) -> None:
        user_conns = self._connections.get(user_id)
        if user_conns and conn_id in user_conns:
            del user_conns[conn_id]
            if not user_conns:
                del self._connections[user_id]
        logger.info("ws_disconnected", user_id=str(user_id), connection_id=conn_id)

    def active_connection_count(self) -> int:
        return sum(len(conns) for conns in self._connections.values())

    def is_user_connected(self, user_id: uuid.UUID) -> bool:
        return bool(self._connections.get(user_id))

    async def send_to_user(self, user_id: uuid.UUID, payload: dict) -> None:
        conns = list(self._connections.get(user_id, {}).items())
        for conn_id, ws in conns:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(user_id, conn_id)

    async def broadcast_to_users(self, user_ids: list[uuid.UUID], payload: dict) -> None:
        for uid in set(user_ids):
            await self.send_to_user(uid, payload)


ws_manager = ConnectionManager()
