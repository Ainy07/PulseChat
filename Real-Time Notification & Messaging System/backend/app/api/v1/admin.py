import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.message import Message
from app.models.user import User
from app.schemas.common import ApiResponse
from app.ws.manager import ws_manager

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats", response_model=ApiResponse[dict])
async def get_admin_stats(
    _: tuple[User, uuid.UUID] = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[dict]:
    """Retrieve platform-wide operational metrics (admin only)."""
    total_users = int((await db.execute(select(func.count(User.id)))).scalar_one() or 0)
    active_users = int(
        (await db.execute(select(func.count(User.id)).where(User.status == "active"))).scalar_one()
        or 0
    )
    total_messages = int((await db.execute(select(func.count(Message.id)))).scalar_one() or 0)
    return ApiResponse(
        data={
            "total_users": total_users,
            "active_users": active_users,
            "total_messages": total_messages,
            "active_ws_connections": ws_manager.active_connection_count(),
        }
    )


@router.get("/audit-logs", response_model=ApiResponse[list[dict]])
async def get_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    _: tuple[User, uuid.UUID] = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> ApiResponse[list[dict]]:
    """Retrieve recent security audit logs (admin only)."""
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    logs = (await db.execute(stmt)).scalars().all()
    return ApiResponse(
        data=[
            {
                "id": str(log.id),
                "actor_id": str(log.actor_id) if log.actor_id else None,
                "action": log.action,
                "resource_type": log.resource_type,
                "resource_id": log.resource_id,
                "created_at": log.created_at.isoformat(),
            }
            for log in logs
        ]
    )
