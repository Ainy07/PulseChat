import uuid

import jwt
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from pydantic import ValidationError

from app.core.exceptions import AppException
from app.core.logging import get_logger
from app.core.security import decode_token
from app.db.session import AsyncSessionLocal
from app.redis.presence import presence_manager
from app.redis.pubsub import pubsub_manager
from app.repositories.conversation_repository import ConversationRepository
from app.repositories.user_repository import UserRepository
from app.schemas.message import MessageCreate, MessageResponse
from app.services.message_service import MessageService
from app.services.presence_service import PresenceService
from app.services.receipt_service import ReceiptService
from app.ws.manager import ws_manager

router = APIRouter(tags=["WebSocket"])
logger = get_logger(__name__)


async def _authenticate_ws(token: str) -> uuid.UUID | None:
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            return None
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        return None

    async with AsyncSessionLocal() as db:
        user = await UserRepository(db).get_by_id(user_id)
        if not user or user.status != "active":
            return None
        return user.id


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
) -> None:
    """Authenticated WebSocket endpoint for real-time messaging."""
    user_id = await _authenticate_ws(token)
    if not user_id:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    conn_id = await ws_manager.connect(user_id, websocket)
    await presence_manager.mark_online(user_id, conn_id)
    try:
        while True:
            data = await websocket.receive_json()
            event = data.get("event")
            payload_data = data.get("data", {})

            if event == "heartbeat":
                await presence_manager.heartbeat(user_id, conn_id)
                await ws_manager.send_to_user(user_id, {"event": "heartbeat.ack", "data": {}})
                continue

            if event in ("call.offer", "call.answer", "call.ice", "call.end", "call.reject"):
                target_raw = payload_data.get("target_user_id")
                try:
                    target_id = uuid.UUID(str(target_raw))
                except (ValueError, TypeError):
                    continue
                signal_payload = {
                    **payload_data,
                    "from_user_id": str(user_id),
                }
                await pubsub_manager.publish_to_users([target_id], event, signal_payload)
                continue

            if event in ("user.typing", "user.stop_typing"):
                conv_id_raw = payload_data.get("conversation_id")
                try:
                    conv_id = uuid.UUID(str(conv_id_raw))
                except (ValueError, TypeError):
                    continue
                async with AsyncSessionLocal() as db:
                    conv_repo = ConversationRepository(db)
                    if await conv_repo.get_member(conv_id, user_id):
                        conv = await conv_repo.get_by_id(conv_id)
                        if event == "user.typing":
                            await presence_manager.set_typing(conv_id, user_id)
                        else:
                            await presence_manager.clear_typing(conv_id, user_id)
                        if conv:
                            recipients = [
                                m.user_id for m in conv.members if m.left_at is None and m.user_id != user_id
                            ]
                            await pubsub_manager.publish_to_users(
                                recipients,
                                event,
                                {"conversation_id": str(conv_id), "user_id": str(user_id)},
                            )
                continue

            if event in ("message.delivered", "message.read"):
                msg_id_raw = payload_data.get("message_id")
                try:
                    msg_id = uuid.UUID(str(msg_id_raw))
                except (ValueError, TypeError):
                    continue
                async with AsyncSessionLocal() as db:
                    try:
                        r_service = ReceiptService(db)
                        if event == "message.delivered":
                            receipt, sender_id = await r_service.mark_delivered(msg_id, user_id)
                        else:
                            receipt, sender_id = await r_service.mark_read(msg_id, user_id)
                        await pubsub_manager.publish_to_users(
                            [sender_id],
                            "message.status.updated",
                            {
                                "message_id": str(msg_id),
                                "user_id": str(user_id),
                                "status": receipt.status,
                            },
                        )
                    except AppException as exc:
                        await ws_manager.send_to_user(
                            user_id,
                            {
                                "event": "message.error",
                                "data": {"code": exc.error_code, "message": exc.message},
                            },
                        )
                continue

            if event == "message.send":
                try:
                    msg_in = MessageCreate(**payload_data)
                except ValidationError as exc:
                    await ws_manager.send_to_user(
                        user_id,
                        {
                            "event": "message.error",
                            "data": {"code": "VALIDATION_ERROR", "details": exc.errors()},
                        },
                    )
                    continue

                async with AsyncSessionLocal() as db:
                    try:
                        service = MessageService(db)
                        msg, member_ids = await service.send_message(user_id, msg_in)
                        serialized = MessageResponse.model_validate(msg).model_dump(mode="json")
                        await ws_manager.send_to_user(
                            user_id, {"event": "message.sent", "data": serialized}
                        )
                        recipients = [uid for uid in member_ids if uid != user_id]
                        await pubsub_manager.publish_to_users(
                            recipients, "message.new", serialized
                        )
                        if recipients:
                            from app.models.notification import Notification
                            sender_obj = await UserRepository(db).get_by_id(user_id)
                            sender_name = (
                                (sender_obj.full_name or sender_obj.username)
                                if sender_obj
                                else "Someone"
                            )
                            preview = (msg.content or "")[:140]
                            for rec_id in recipients:
                                db.add(
                                    Notification(
                                        user_id=rec_id,
                                        notification_type="new_message",
                                        title=f"New message from {sender_name}",
                                        body=preview,
                                        reference_id=msg.conversation_id,
                                    )
                                )
                            await db.commit()
                    except AppException as exc:
                        await ws_manager.send_to_user(
                            user_id,
                            {
                                "event": "message.error",
                                "data": {"code": exc.error_code, "message": exc.message},
                            },
                        )
            else:
                await ws_manager.send_to_user(
                    user_id,
                    {
                        "event": "message.error",
                        "data": {"code": "UNKNOWN_EVENT", "message": f"Unsupported event: {event}"},
                    },
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(user_id, conn_id)
        if await presence_manager.mark_offline(user_id, conn_id):
            async with AsyncSessionLocal() as db:
                await PresenceService(db).update_last_seen(user_id)
    except Exception as exc:
        logger.exception("ws_unexpected_error", user_id=str(user_id), error=str(exc))
        ws_manager.disconnect(user_id, conn_id)
        if await presence_manager.mark_offline(user_id, conn_id):
            async with AsyncSessionLocal() as db:
                await PresenceService(db).update_last_seen(user_id)
