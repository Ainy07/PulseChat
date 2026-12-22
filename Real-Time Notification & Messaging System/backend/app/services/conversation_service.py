import uuid
from datetime import UTC, datetime

from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.conversation import Conversation, ConversationMember
from app.repositories.conversation_repository import ConversationRepository
from app.repositories.user_repository import UserRepository
from app.schemas.conversation import (
    AddMembersRequest,
    DirectConversationCreate,
    GroupConversationCreate,
    GroupConversationUpdate,
    UpdateMemberRoleRequest,
)


def make_direct_key(user_a: uuid.UUID, user_b: uuid.UUID) -> str:
    """Return deterministic sorted key for a 1:1 conversation."""
    ordered = sorted([str(user_a), str(user_b)])
    return f"{ordered[0]}:{ordered[1]}"


class ConversationService:
    """Business logic for 1:1 and group conversation management."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.conv_repo = ConversationRepository(db)
        self.user_repo = UserRepository(db)

    async def _require_active_member(
        self, conversation_id: uuid.UUID, user_id: uuid.UUID
    ) -> tuple[Conversation, ConversationMember]:
        conv = await self.conv_repo.get_by_id(conversation_id)
        if not conv:
            raise AppException(
                message="Conversation not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="CONVERSATION_NOT_FOUND",
            )
        member = await self.conv_repo.get_member(conversation_id, user_id)
        if not member:
            raise AppException(
                message="You are not a member of this conversation",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="NOT_CONVERSATION_MEMBER",
            )
        return conv, member

    async def _require_group_admin(
        self, conversation_id: uuid.UUID, user_id: uuid.UUID
    ) -> tuple[Conversation, ConversationMember]:
        conv, member = await self._require_active_member(conversation_id, user_id)
        if conv.type != "group":
            raise AppException(
                message="Operation only valid for group conversations",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="NOT_A_GROUP",
            )
        if member.role != "admin":
            raise AppException(
                message="Group administrator privileges required",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="GROUP_ADMIN_REQUIRED",
            )
        return conv, member

    async def get_or_create_direct(
        self, current_user_id: uuid.UUID, payload: DirectConversationCreate
    ) -> Conversation:
        if current_user_id == payload.recipient_id:
            raise AppException(
                message="Cannot create direct conversation with yourself",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_RECIPIENT",
            )
        recipient = await self.user_repo.get_by_id(payload.recipient_id)
        if not recipient or recipient.status != "active":
            raise AppException(
                message="Recipient user not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
            )

        direct_key = make_direct_key(current_user_id, payload.recipient_id)
        existing = await self.conv_repo.get_by_direct_key(direct_key)
        if existing:
            return existing

        conv = Conversation(
            type="direct",
            created_by=current_user_id,
            direct_key=direct_key,
            members=[
                ConversationMember(
                    user_id=current_user_id, role="member", joined_at=datetime.now(UTC)
                ),
                ConversationMember(
                    user_id=payload.recipient_id, role="member", joined_at=datetime.now(UTC)
                ),
            ],
        )
        await self.conv_repo.create(conv)
        await self.db.commit()
        return await self.conv_repo.get_by_id(conv.id)  # type: ignore[return-value]

    async def create_group(
        self, current_user_id: uuid.UUID, payload: GroupConversationCreate
    ) -> Conversation:
        unique_members = {uid for uid in payload.member_ids if uid != current_user_id}
        members = [
            ConversationMember(user_id=current_user_id, role="admin", joined_at=datetime.now(UTC))
        ]
        for uid in unique_members:
            user = await self.user_repo.get_by_id(uid)
            if not user or user.status != "active":
                raise AppException(
                    message=f"User {uid} not found or inactive",
                    status_code=status.HTTP_404_NOT_FOUND,
                    error_code="USER_NOT_FOUND",
                )
            members.append(
                ConversationMember(user_id=uid, role="member", joined_at=datetime.now(UTC))
            )

        conv = Conversation(
            type="group",
            name=payload.name,
            description=payload.description,
            created_by=current_user_id,
            members=members,
        )
        await self.conv_repo.create(conv)
        await self.db.commit()
        return await self.conv_repo.get_by_id(conv.id)  # type: ignore[return-value]

    async def list_conversations(self, user_id: uuid.UUID) -> list[Conversation]:
        return await self.conv_repo.list_for_user(user_id)

    async def get_conversation(
        self, conversation_id: uuid.UUID, user_id: uuid.UUID
    ) -> Conversation:
        conv, _ = await self._require_active_member(conversation_id, user_id)
        return conv

    async def update_group(
        self, conversation_id: uuid.UUID, user_id: uuid.UUID, payload: GroupConversationUpdate
    ) -> Conversation:
        conv, _ = await self._require_group_admin(conversation_id, user_id)
        if payload.name is not None:
            conv.name = payload.name
        if payload.description is not None:
            conv.description = payload.description
        if payload.is_archived is not None:
            conv.is_archived = payload.is_archived
        await self.db.commit()
        return await self.conv_repo.get_by_id(conv.id)  # type: ignore[return-value]

    async def add_members(
        self, conversation_id: uuid.UUID, user_id: uuid.UUID, payload: AddMembersRequest
    ) -> Conversation:
        await self._require_group_admin(conversation_id, user_id)
        for uid in set(payload.user_ids):
            user = await self.user_repo.get_by_id(uid)
            if not user or user.status != "active":
                raise AppException(
                    message=f"User {uid} not found or inactive",
                    status_code=status.HTTP_404_NOT_FOUND,
                    error_code="USER_NOT_FOUND",
                )
            existing = await self.conv_repo.get_member(conversation_id, uid)
            if not existing:
                await self.conv_repo.add_member(conversation_id, uid, role="member")
        await self.db.commit()
        return await self.conv_repo.get_by_id(conversation_id)  # type: ignore[return-value]

    async def remove_member(
        self, conversation_id: uuid.UUID, actor_id: uuid.UUID, target_user_id: uuid.UUID
    ) -> None:
        await self._require_group_admin(conversation_id, actor_id)
        target_member = await self.conv_repo.get_member(conversation_id, target_user_id)
        if not target_member:
            raise AppException(
                message="Member not found in conversation",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="MEMBER_NOT_FOUND",
            )
        await self.conv_repo.mark_member_left(target_member)
        await self.db.commit()

    async def update_member_role(
        self,
        conversation_id: uuid.UUID,
        actor_id: uuid.UUID,
        target_user_id: uuid.UUID,
        payload: UpdateMemberRoleRequest,
    ) -> None:
        await self._require_group_admin(conversation_id, actor_id)
        target_member = await self.conv_repo.get_member(conversation_id, target_user_id)
        if not target_member:
            raise AppException(
                message="Member not found in conversation",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="MEMBER_NOT_FOUND",
            )
        target_member.role = payload.role
        await self.db.commit()

    async def leave_group(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> None:
        conv, member = await self._require_active_member(conversation_id, user_id)
        if conv.type != "group":
            raise AppException(
                message="Cannot leave a direct conversation",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="NOT_A_GROUP",
            )
        await self.conv_repo.mark_member_left(member)
        await self.db.commit()
