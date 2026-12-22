import uuid
from datetime import datetime

from sqlalchemy import JSON, DateTime, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin


class Story(Base, UUIDTimestampMixin):
    """24-hour user status / story persisted in MySQL."""

    __tablename__ = "stories"

    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), index=True, nullable=False)
    user_name: Mapped[str] = mapped_column(String(120), nullable=False)
    text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    song: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    song_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    media_type: Mapped[str] = mapped_column(String(20), default="text", nullable=False)
    media_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    bg: Mapped[str] = mapped_column(String(40), default="#6366F1", nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    viewers: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    likes: Mapped[list] = mapped_column(JSON, default=list, nullable=False)


class PollVote(Base, UUIDTimestampMixin):
    """Single vote per user per poll message persisted in MySQL."""

    __tablename__ = "poll_votes"
    __table_args__ = (
        UniqueConstraint("message_id", "user_id", name="uq_poll_vote_msg_user"),
    )

    message_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    option_index: Mapped[int] = mapped_column(Integer, nullable=False)


class PinnedMessage(Base, UUIDTimestampMixin):
    """Pinned message per conversation persisted in MySQL."""

    __tablename__ = "pinned_messages"
    __table_args__ = (
        UniqueConstraint("conversation_id", "message_id", name="uq_pinned_conv_msg"),
    )

    conversation_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), index=True, nullable=False)
    message_id: Mapped[str] = mapped_column(String(64), nullable=False)
    pinned_by: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)


class EntityAvatar(Base, UUIDTimestampMixin):
    """Custom photo/sticker avatar & profile extras for any user or group."""

    __tablename__ = "entity_avatars"

    entity_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    avatar_photo: Mapped[str | None] = mapped_column(Text, nullable=True)
    avatar_sticker: Mapped[str | None] = mapped_column(String(32), nullable=True)
    bio: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    instagram: Mapped[str] = mapped_column(String(255), default="", nullable=False)
