import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.message import MessageResponse, MessageUpdate, PaginatedMessagesResponse
from app.services.message_service import MessageService
from app.services.receipt_service import ReceiptService

router = APIRouter(tags=["Messages"])


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=ApiResponse[PaginatedMessagesResponse],
)
async def get_conversation_messages(
    conversation_id: uuid.UUID,
    cursor: datetime | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[PaginatedMessagesResponse]:
    """Retrieve cursor-paginated message history for a conversation."""
    user, _ = current
    service = MessageService(db)
    messages = await service.get_history(conversation_id, user.id, cursor=cursor, limit=limit)
    next_cursor = messages[-1].created_at if len(messages) == limit else None
    return ApiResponse(
        data=PaginatedMessagesResponse(
            items=[MessageResponse.model_validate(m) for m in messages],
            next_cursor=next_cursor,
        )
    )


@router.patch("/messages/{message_id}", response_model=ApiResponse[MessageResponse])
async def edit_message(
    message_id: uuid.UUID,
    payload: MessageUpdate,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[MessageResponse]:
    """Edit a message sent by the authenticated user."""
    user, _ = current
    service = MessageService(db)
    msg = await service.edit_message(message_id, user.id, payload)
    return ApiResponse(message="Message updated", data=MessageResponse.model_validate(msg))


@router.delete("/messages/{message_id}", response_model=ApiResponse[MessageResponse])
async def delete_message(
    message_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[MessageResponse]:
    """Soft-delete a message sent by the authenticated user."""
    user, _ = current
    service = MessageService(db)
    msg = await service.delete_message(message_id, user.id)
    return ApiResponse(message="Message deleted", data=MessageResponse.model_validate(msg))


@router.post("/messages/{message_id}/read", response_model=ApiResponse[dict])
async def mark_message_read(
    message_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Mark a message as read by the authenticated user."""
    user, _ = current
    service = ReceiptService(db)
    receipt, _ = await service.mark_read(message_id, user.id)
    return ApiResponse(
        message="Message marked as read",
        data={"message_id": str(message_id), "status": receipt.status},
    )


@router.get("/conversations/{conversation_id}/unread-count", response_model=ApiResponse[dict])
async def get_unread_count(
    conversation_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Get unread message count for a conversation."""
    user, _ = current
    service = ReceiptService(db)
    count = await service.get_unread_count(conversation_id, user.id)
    return ApiResponse(data={"conversation_id": str(conversation_id), "unread_count": count})


@router.get("/messages/{message_id}/reactions", response_model=ApiResponse[list[dict]])
async def list_reactions(
    message_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[dict]]:
    """List all reactions for a message."""
    from fastapi import status
    from sqlalchemy import select
    from app.core.exceptions import AppException
    from app.models.message import Message, MessageReaction
    from app.repositories.conversation_repository import ConversationRepository

    user, _ = current
    msg = (await db.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    if not msg:
        raise AppException("Message not found", status.HTTP_404_NOT_FOUND, "MESSAGE_NOT_FOUND")
    member = await ConversationRepository(db).get_member(msg.conversation_id, user.id)
    if not member or member.left_at is not None:
        raise AppException("Not authorized", status.HTTP_403_FORBIDDEN, "FORBIDDEN")

    rows = (
        await db.execute(select(MessageReaction).where(MessageReaction.message_id == message_id))
    ).scalars().all()
    return ApiResponse(
        data=[
            {
                "id": str(r.id),
                "message_id": str(r.message_id),
                "user_id": str(r.user_id),
                "emoji": r.emoji,
            }
            for r in rows
        ]
    )


@router.post("/messages/{message_id}/reactions", response_model=ApiResponse[dict])
async def add_reaction(
    message_id: uuid.UUID,
    payload: dict,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Add an emoji reaction to a message (prevents duplicates)."""
    from fastapi import status
    from sqlalchemy import select
    from app.core.exceptions import AppException
    from app.models.message import Message, MessageReaction
    from app.redis.pubsub import pubsub_manager
    from app.repositories.conversation_repository import ConversationRepository

    user, _ = current
    emoji = str(payload.get("emoji", "")).strip()
    if not emoji or len(emoji) > 32:
        raise AppException("Valid emoji is required", status.HTTP_400_BAD_REQUEST, "INVALID_EMOJI")

    msg = (await db.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    if not msg:
        raise AppException("Message not found", status.HTTP_404_NOT_FOUND, "MESSAGE_NOT_FOUND")

    conv_repo = ConversationRepository(db)
    member = await conv_repo.get_member(msg.conversation_id, user.id)
    if not member or member.left_at is not None:
        raise AppException("Not authorized", status.HTTP_403_FORBIDDEN, "FORBIDDEN")

    existing_rows = (
        await db.execute(
            select(MessageReaction).where(
                MessageReaction.message_id == message_id,
                MessageReaction.user_id == user.id,
            )
        )
    ).scalars().all()

    same = next((r for r in existing_rows if r.emoji == emoji), None)
    if same:
        data = {
            "id": str(same.id),
            "message_id": str(same.message_id),
            "conversation_id": str(msg.conversation_id),
            "user_id": str(same.user_id),
            "emoji": same.emoji,
        }
        return ApiResponse(message="Reaction already exists", data=data)

    conv = await conv_repo.get_by_id(msg.conversation_id)
    recipients = [m.user_id for m in conv.members if m.left_at is None] if conv else []

    for old in existing_rows:
        old_data = {
            "id": str(old.id),
            "message_id": str(old.message_id),
            "conversation_id": str(msg.conversation_id),
            "user_id": str(old.user_id),
            "emoji": old.emoji,
        }
        await db.delete(old)
        await pubsub_manager.publish_to_users(recipients, "reaction.removed", old_data)

    reaction = MessageReaction(message_id=message_id, user_id=user.id, emoji=emoji)
    db.add(reaction)
    await db.commit()
    await db.refresh(reaction)

    data = {
        "id": str(reaction.id),
        "message_id": str(reaction.message_id),
        "conversation_id": str(msg.conversation_id),
        "user_id": str(reaction.user_id),
        "emoji": reaction.emoji,
    }
    if recipients:
        await pubsub_manager.publish_to_users(recipients, "reaction.added", data)
    return ApiResponse(message="Reaction added", data=data)


@router.delete("/messages/{message_id}/reactions/{reaction_id}", response_model=ApiResponse[dict])
async def remove_reaction(
    message_id: uuid.UUID,
    reaction_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Remove the authenticated user's reaction from a message."""
    from fastapi import status
    from sqlalchemy import select
    from app.core.exceptions import AppException
    from app.models.message import Message, MessageReaction
    from app.redis.pubsub import pubsub_manager
    from app.repositories.conversation_repository import ConversationRepository

    user, _ = current
    reaction = (
        await db.execute(
            select(MessageReaction).where(
                MessageReaction.id == reaction_id,
                MessageReaction.message_id == message_id,
            )
        )
    ).scalar_one_or_none()
    if not reaction:
        raise AppException("Reaction not found", status.HTTP_404_NOT_FOUND, "REACTION_NOT_FOUND")
    if reaction.user_id != user.id:
        raise AppException("Not authorized to remove this reaction", status.HTTP_403_FORBIDDEN, "FORBIDDEN")

    msg = (await db.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    data = {
        "id": str(reaction.id),
        "message_id": str(reaction.message_id),
        "conversation_id": str(msg.conversation_id) if msg else "",
        "user_id": str(reaction.user_id),
        "emoji": reaction.emoji,
    }
    await db.delete(reaction)
    await db.commit()

    if msg:
        conv = await ConversationRepository(db).get_by_id(msg.conversation_id)
        if conv:
            recipients = [m.user_id for m in conv.members if m.left_at is None]
            await pubsub_manager.publish_to_users(recipients, "reaction.removed", data)
    return ApiResponse(message="Reaction removed", data=data)


@router.get("/messages/{message_id}/info", response_model=ApiResponse[dict])
async def get_message_info(
    message_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Return message metadata and per-recipient delivery/read receipt breakdown."""
    from fastapi import status
    from sqlalchemy import select
    from app.core.exceptions import AppException
    from app.models.message import Message
    from app.models.receipt import MessageReceipt
    from app.models.user import User as UserModel
    from app.repositories.conversation_repository import ConversationRepository

    user, _ = current
    msg = (await db.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    if not msg:
        raise AppException("Message not found", status.HTTP_404_NOT_FOUND, "MESSAGE_NOT_FOUND")

    conv_repo = ConversationRepository(db)
    conv = await conv_repo.get_by_id(msg.conversation_id)
    if not conv:
        raise AppException("Conversation not found", status.HTTP_404_NOT_FOUND, "CONVERSATION_NOT_FOUND")

    member = await conv_repo.get_member(msg.conversation_id, user.id)
    if not member or member.left_at is not None:
        raise AppException("Not authorized", status.HTTP_403_FORBIDDEN, "FORBIDDEN")

    member_ids = [m.user_id for m in conv.members if m.left_at is None]
    users_rows = (
        await db.execute(select(UserModel).where(UserModel.id.in_(member_ids)))
    ).scalars().all()
    user_map = {u.id: (u.full_name or u.username) for u in users_rows}

    receipts = (
        await db.execute(select(MessageReceipt).where(MessageReceipt.message_id == message_id))
    ).scalars().all()
    receipt_by_user = {r.user_id: r for r in receipts}

    read_by = []
    delivered_not_read = []
    pending = []

    for m in conv.members:
        if m.left_at is not None or m.user_id == msg.sender_id:
            continue
        name = user_map.get(m.user_id, "User")
        r = receipt_by_user.get(m.user_id)
        if r and (r.status == "READ" or r.read_at is not None):
            read_by.append(
                {
                    "user_id": str(m.user_id),
                    "name": name,
                    "delivered_at": r.delivered_at.isoformat() if r.delivered_at else None,
                    "read_at": r.read_at.isoformat() if r.read_at else None,
                }
            )
        elif r and (r.status == "DELIVERED" or r.delivered_at is not None):
            delivered_not_read.append(
                {
                    "user_id": str(m.user_id),
                    "name": name,
                    "delivered_at": r.delivered_at.isoformat() if r.delivered_at else None,
                }
            )
        else:
            pending.append({"user_id": str(m.user_id), "name": name})

    return ApiResponse(
        data={
            "message": {
                "id": str(msg.id),
                "conversation_id": str(msg.conversation_id),
                "conversation_name": conv.name or "Direct Chat",
                "sender_id": str(msg.sender_id),
                "sender_name": user_map.get(msg.sender_id, "User"),
                "content": "This message was deleted" if msg.is_deleted else msg.content,
                "message_type": msg.message_type,
                "is_edited": msg.is_edited,
                "is_deleted": msg.is_deleted,
                "created_at": msg.created_at.isoformat() if msg.created_at else None,
                "updated_at": msg.updated_at.isoformat() if msg.updated_at else None,
            },
            "summary": {
                "total_recipients": len(read_by) + len(delivered_not_read) + len(pending),
                "read_count": len(read_by),
                "delivered_count": len(delivered_not_read),
                "pending_count": len(pending),
            },
            "read_by": read_by,
            "delivered_not_read": delivered_not_read,
            "pending": pending,
        }
    )
