import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.exceptions import AppException
from app.db.session import get_db
from app.models.sync_features import EntityAvatar, PinnedMessage, PollVote, Story
from app.models.user import User
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/sync", tags=["Sync Features"])


def _serialize_story(s: Story) -> dict:
    return {
        "id": str(s.id),
        "userId": str(s.user_id),
        "userName": s.user_name,
        "text": s.text,
        "song": s.song,
        "songData": s.song_url,
        "mediaType": s.media_type,
        "mediaData": s.media_data,
        "bg": s.bg,
        "createdAt": s.created_at.isoformat() if s.created_at else None,
        "expiresAt": s.expires_at.timestamp() * 1000 if s.expires_at else 0,
        "viewers": s.viewers or [],
        "likes": s.likes or [],
    }


@router.get("/stories", response_model=ApiResponse[list[dict]])
async def list_stories(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[dict]]:
    now = datetime.now(UTC)
    rows = (
        await db.execute(
            select(Story).where(Story.expires_at > now).order_by(Story.created_at.desc())
        )
    ).scalars().all()
    return ApiResponse(data=[_serialize_story(s) for s in rows])


@router.post("/stories", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def create_story(
    payload: dict,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    user, _ = current
    story = Story(
        user_id=user.id,
        user_name=user.full_name or user.username,
        text=str(payload.get("text", "")),
        song=str(payload.get("song", ""))[:255],
        song_url=payload.get("songData"),
        media_type=str(payload.get("mediaType", "text"))[:20],
        media_data=payload.get("mediaData"),
        bg=str(payload.get("bg", "#6366F1"))[:40],
        expires_at=datetime.now(UTC) + timedelta(hours=24),
        viewers=[],
        likes=[],
    )
    db.add(story)
    await db.commit()
    await db.refresh(story)
    return ApiResponse(data=_serialize_story(story))


@router.post("/stories/{story_id}/view", response_model=ApiResponse[dict])
async def view_story(
    story_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    user, _ = current
    story = (await db.execute(select(Story).where(Story.id == story_id))).scalar_one_or_none()
    if not story:
        raise AppException("Story not found", status.HTTP_404_NOT_FOUND, "STORY_NOT_FOUND")
    if story.user_id != user.id:
        viewers = list(story.viewers or [])
        if not any(v.get("userId") == str(user.id) for v in viewers):
            viewers.append(
                {
                    "userId": str(user.id),
                    "name": user.full_name or user.username,
                    "at": datetime.now(UTC).isoformat(),
                }
            )
            story.viewers = viewers
            await db.commit()
            await db.refresh(story)
    return ApiResponse(data=_serialize_story(story))


@router.post("/stories/{story_id}/like", response_model=ApiResponse[dict])
async def like_story(
    story_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    user, _ = current
    story = (await db.execute(select(Story).where(Story.id == story_id))).scalar_one_or_none()
    if not story:
        raise AppException("Story not found", status.HTTP_404_NOT_FOUND, "STORY_NOT_FOUND")
    if story.user_id == user.id:
        raise AppException("Cannot like your own story", status.HTTP_400_BAD_REQUEST, "SELF_LIKE")
    likes = list(story.likes or [])
    uid = str(user.id)
    if uid in likes:
        likes.remove(uid)
    else:
        likes.append(uid)
    story.likes = likes
    await db.commit()
    await db.refresh(story)
    return ApiResponse(data=_serialize_story(story))


@router.delete("/stories/{story_id}", response_model=ApiResponse[None])
async def delete_story(
    story_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[None]:
    user, _ = current
    story = (await db.execute(select(Story).where(Story.id == story_id))).scalar_one_or_none()
    if not story:
        raise AppException("Story not found", status.HTTP_404_NOT_FOUND, "STORY_NOT_FOUND")
    if story.user_id != user.id:
        raise AppException("Not authorized", status.HTTP_403_FORBIDDEN, "FORBIDDEN")
    await db.delete(story)
    await db.commit()
    return ApiResponse(message="Story deleted")


@router.get("/polls/{message_id}/votes", response_model=ApiResponse[dict])
async def get_poll_votes(
    message_id: str,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    rows = (
        await db.execute(select(PollVote).where(PollVote.message_id == message_id))
    ).scalars().all()
    return ApiResponse(data={str(r.user_id): r.option_index for r in rows})


@router.post("/polls/{message_id}/vote", response_model=ApiResponse[dict])
async def cast_poll_vote(
    message_id: str,
    payload: dict,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    user, _ = current
    option_index = int(payload.get("option_index", 0))
    existing = (
        await db.execute(
            select(PollVote).where(
                PollVote.message_id == message_id, PollVote.user_id == user.id
            )
        )
    ).scalar_one_or_none()
    if existing:
        existing.option_index = option_index
    else:
        db.add(PollVote(message_id=message_id, user_id=user.id, option_index=option_index))
    await db.commit()
    rows = (
        await db.execute(select(PollVote).where(PollVote.message_id == message_id))
    ).scalars().all()
    return ApiResponse(data={str(r.user_id): r.option_index for r in rows})


@router.get("/conversations/{conversation_id}/pins", response_model=ApiResponse[list[str]])
async def get_pinned_messages(
    conversation_id: uuid.UUID,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[str]]:
    rows = (
        await db.execute(
            select(PinnedMessage).where(PinnedMessage.conversation_id == conversation_id)
        )
    ).scalars().all()
    return ApiResponse(data=[r.message_id for r in rows])


@router.post("/conversations/{conversation_id}/pins/{message_id}", response_model=ApiResponse[list[str]])
async def toggle_pin_message(
    conversation_id: uuid.UUID,
    message_id: str,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[str]]:
    user, _ = current
    existing = (
        await db.execute(
            select(PinnedMessage).where(
                PinnedMessage.conversation_id == conversation_id,
                PinnedMessage.message_id == message_id,
            )
        )
    ).scalar_one_or_none()
    if existing:
        await db.delete(existing)
    else:
        db.add(
            PinnedMessage(
                conversation_id=conversation_id, message_id=message_id, pinned_by=user.id
            )
        )
    await db.commit()
    rows = (
        await db.execute(
            select(PinnedMessage).where(PinnedMessage.conversation_id == conversation_id)
        )
    ).scalars().all()
    return ApiResponse(data=[r.message_id for r in rows])


@router.get("/avatars", response_model=ApiResponse[dict])
async def list_avatars(
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    rows = (await db.execute(select(EntityAvatar))).scalars().all()
    return ApiResponse(
        data={
            r.entity_id: {
                "avatarPhoto": r.avatar_photo,
                "avatarSticker": r.avatar_sticker,
                "bio": r.bio,
                "instagram": r.instagram,
            }
            for r in rows
        }
    )


@router.put("/avatars/{entity_id}", response_model=ApiResponse[dict])
async def upsert_avatar(
    entity_id: str,
    payload: dict,
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    row = (
        await db.execute(select(EntityAvatar).where(EntityAvatar.entity_id == entity_id))
    ).scalar_one_or_none()
    if not row:
        row = EntityAvatar(entity_id=entity_id)
        db.add(row)
    if "avatarPhoto" in payload:
        row.avatar_photo = payload["avatarPhoto"]
    if "avatarSticker" in payload:
        row.avatar_sticker = payload["avatarSticker"]
    if "bio" in payload:
        row.bio = str(payload["bio"] or "")[:500]
    if "instagram" in payload:
        row.instagram = str(payload["instagram"] or "")[:255]
    await db.commit()
    await db.refresh(row)
    return ApiResponse(
        data={
            "avatarPhoto": row.avatar_photo,
            "avatarSticker": row.avatar_sticker,
            "bio": row.bio,
            "instagram": row.instagram,
        }
    )
