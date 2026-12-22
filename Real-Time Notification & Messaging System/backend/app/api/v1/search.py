import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.conversation import ConversationResponse
from app.schemas.message import MessageResponse, PaginatedMessagesResponse
from app.services.search_service import SearchService

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("/messages", response_model=ApiResponse[PaginatedMessagesResponse])
async def search_messages(
    q: str | None = Query(default=None, max_length=200),
    conversation_id: uuid.UUID | None = Query(default=None),
    sender_id: uuid.UUID | None = Query(default=None),
    message_type: str | None = Query(default=None, pattern=r"^(text|file|system)$"),
    from_date: datetime | None = Query(default=None),
    to_date: datetime | None = Query(default=None),
    cursor: datetime | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[PaginatedMessagesResponse]:
    """Search messages within conversations the authenticated user belongs to."""
    user, _ = current
    service = SearchService(db)
    messages = await service.search_messages(
        user_id=user.id,
        query=q,
        conversation_id=conversation_id,
        sender_id=sender_id,
        message_type=message_type,
        from_date=from_date,
        to_date=to_date,
        cursor=cursor,
        limit=limit,
    )
    next_cursor = messages[-1].created_at if len(messages) == limit else None
    return ApiResponse(
        data=PaginatedMessagesResponse(
            items=[MessageResponse.model_validate(m) for m in messages],
            next_cursor=next_cursor,
        )
    )


@router.get("/conversations", response_model=ApiResponse[list[ConversationResponse]])
async def search_conversations(
    q: str = Query(min_length=1, max_length=120),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[ConversationResponse]]:
    """Search conversations by name for the authenticated user."""
    user, _ = current
    service = SearchService(db)
    convs = await service.search_conversations(user.id, q)
    return ApiResponse(data=[ConversationResponse.model_validate(c) for c in convs])


@router.get("/gifs", response_model=ApiResponse[list[dict]])
async def search_gifs(
    q: str = Query(default="", max_length=100),
    limit: int = Query(default=24, ge=1, le=50),
    current: tuple[User, uuid.UUID] = Depends(get_current_user),
) -> ApiResponse[list[dict]]:
    """Proxy search to Giphy API so the API key stays secret on the backend."""
    import asyncio
    import json
    import urllib.parse
    import urllib.request
    from app.core.config import get_settings

    settings = get_settings()
    if not settings.GIPHY_API_KEY:
        return ApiResponse(data=[])

    def _fetch() -> list[dict]:
        params = {
            "api_key": settings.GIPHY_API_KEY,
            "limit": str(limit),
            "rating": "pg-13",
        }
        if q.strip():
            params["q"] = q.strip()
            endpoint = "https://api.giphy.com/v1/gifs/search"
        else:
            endpoint = "https://api.giphy.com/v1/gifs/trending"
        url = f"{endpoint}?{urllib.parse.urlencode(params)}"
        with urllib.request.urlopen(url, timeout=8) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        items = []
        for g in payload.get("data", []):
            images = g.get("images", {})
            thumb = images.get("fixed_width_small", {}).get("url") or images.get("fixed_width", {}).get("url")
            full = images.get("fixed_width", {}).get("url") or thumb
            if full:
                items.append(
                    {
                        "id": g.get("id", ""),
                        "name": g.get("title") or "GIF",
                        "url": full,
                        "thumb": thumb or full,
                    }
                )
        return items

    try:
        results = await asyncio.to_thread(_fetch)
        return ApiResponse(data=results)
    except Exception:
        return ApiResponse(data=[])
