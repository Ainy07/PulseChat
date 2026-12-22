import redis.asyncio as aioredis
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.redis.client import get_redis_client
from app.schemas.common import ApiResponse
from app.schemas.health import HealthStatus
from app.services.health_service import HealthService

router = APIRouter(prefix="/health", tags=["Health"])


def get_health_service(settings: Settings = Depends(get_settings)) -> HealthService:
    """Dependency provider for HealthService."""
    return HealthService(settings=settings)


@router.get("", response_model=ApiResponse[HealthStatus])
async def health_check(
    service: HealthService = Depends(get_health_service),
) -> ApiResponse[HealthStatus]:
    """Check basic application health."""
    result = await service.check_app()
    return ApiResponse(message="Application is healthy", data=result)


@router.get("/database", response_model=ApiResponse[HealthStatus])
async def database_health_check(
    db: AsyncSession = Depends(get_db),
    service: HealthService = Depends(get_health_service),
) -> ApiResponse[HealthStatus]:
    """Check PostgreSQL database connectivity."""
    result = await service.check_database(db)
    return ApiResponse(message="Database is healthy", data=result)


@router.get("/redis", response_model=ApiResponse[HealthStatus])
async def redis_health_check(
    redis_client: aioredis.Redis = Depends(get_redis_client),
    service: HealthService = Depends(get_health_service),
) -> ApiResponse[HealthStatus]:
    """Check Redis connectivity."""
    result = await service.check_redis(redis_client)
    return ApiResponse(message="Redis is healthy", data=result)
