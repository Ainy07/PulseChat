import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.redis.pubsub import pubsub_manager
from app.schemas.common import ApiResponse
from app.schemas.conversation import (
    AddMembersRequest,
    ConversationMemberResponse,
    ConversationResponse,
    DirectConversationCreate,
    GroupConversationCreate,
    GroupConversationUpdate,
    UpdateMemberRoleRequest,
)
from app.services.conversation_service import ConversationService

router = APIRouter(prefix="/conversations", tags=["Conversations"])


@router.post("/direct", response_model=ApiResponse[ConversationResponse])
async def get_or_create_direct_conversation(
    payload: DirectConversationCreate,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[ConversationResponse]:
    """Get or create a 1:1 direct conversation."""
    user, _ = current
    service = ConversationService(db)
    conv = await service.get_or_create_direct(user.id, payload)
    return ApiResponse(data=ConversationResponse.model_validate(conv))


@router.post(
    "/group",
    response_model=ApiResponse[ConversationResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_group_conversation(
    payload: GroupConversationCreate,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[ConversationResponse]:
    """Create a new group conversation."""
    user, _ = current
    service = ConversationService(db)
    conv = await service.create_group(user.id, payload)
    return ApiResponse(message="Group created", data=ConversationResponse.model_validate(conv))


@router.get("", response_model=ApiResponse[list[ConversationResponse]])
async def list_conversations(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[ConversationResponse]]:
    """List all active conversations for the authenticated user."""
    user, _ = current
    service = ConversationService(db)
    convs = await service.list_conversations(user.id)
    return ApiResponse(data=[ConversationResponse.model_validate(c) for c in convs])


@router.get("/{conversation_id}", response_model=ApiResponse[ConversationResponse])
async def get_conversation(
    conversation_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[ConversationResponse]:
    """Retrieve a conversation if the user is a member."""
    user, _ = current
    service = ConversationService(db)
    conv = await service.get_conversation(conversation_id, user.id)
    return ApiResponse(data=ConversationResponse.model_validate(conv))


@router.patch("/{conversation_id}", response_model=ApiResponse[ConversationResponse])
async def update_group_conversation(
    conversation_id: uuid.UUID,
    payload: GroupConversationUpdate,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[ConversationResponse]:
    """Update group name, description, or archive status (admin only)."""
    user, _ = current
    service = ConversationService(db)
    conv = await service.update_group(conversation_id, user.id, payload)
    member_ids = [m.user_id for m in conv.members if m.left_at is None]
    await pubsub_manager.publish_to_users(
        member_ids,
        "group.updated",
        {"conversation_id": str(conversation_id), "name": conv.name, "description": conv.description},
    )
    return ApiResponse(message="Group updated", data=ConversationResponse.model_validate(conv))


@router.get("/{conversation_id}/members", response_model=ApiResponse[list[ConversationMemberResponse]])
async def list_group_members(
    conversation_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[ConversationMemberResponse]]:
    """List active members of a conversation."""
    user, _ = current
    service = ConversationService(db)
    conv = await service.get_conversation(conversation_id, user.id)
    active = [ConversationMemberResponse.model_validate(m) for m in conv.members if m.left_at is None]
    return ApiResponse(data=active)


@router.post("/{conversation_id}/members", response_model=ApiResponse[ConversationResponse])
async def add_group_members(
    conversation_id: uuid.UUID,
    payload: AddMembersRequest,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[ConversationResponse]:
    """Add members to a group conversation (admin only)."""
    user, _ = current
    service = ConversationService(db)
    conv = await service.add_members(conversation_id, user.id, payload)
    member_ids = [m.user_id for m in conv.members if m.left_at is None]
    await pubsub_manager.publish_to_users(
        member_ids,
        "group.member_added",
        {"conversation_id": str(conversation_id), "added_user_ids": [str(u) for u in payload.user_ids]},
    )
    return ApiResponse(message="Members added", data=ConversationResponse.model_validate(conv))


@router.delete("/{conversation_id}/members/{target_user_id}", response_model=ApiResponse[None])
async def remove_group_member(
    conversation_id: uuid.UUID,
    target_user_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Remove a member from a group conversation (admin only)."""
    user, _ = current
    service = ConversationService(db)
    await service.remove_member(conversation_id, user.id, target_user_id)
    await pubsub_manager.publish_to_users(
        [target_user_id],
        "group.member_removed",
        {"conversation_id": str(conversation_id), "user_id": str(target_user_id)},
    )
    return ApiResponse(message="Member removed")


@router.patch("/{conversation_id}/members/{target_user_id}/role", response_model=ApiResponse[None])
async def update_member_role(
    conversation_id: uuid.UUID,
    target_user_id: uuid.UUID,
    payload: UpdateMemberRoleRequest,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Assign or revoke group admin role (admin only)."""
    user, _ = current
    service = ConversationService(db)
    await service.update_member_role(conversation_id, user.id, target_user_id, payload)
    return ApiResponse(message="Member role updated")


@router.post("/{conversation_id}/leave", response_model=ApiResponse[None])
async def leave_group(
    conversation_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    """Leave a group conversation."""
    user, _ = current
    service = ConversationService(db)
    await service.leave_group(conversation_id, user.id)
    return ApiResponse(message="Left group")
