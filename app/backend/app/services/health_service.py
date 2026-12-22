import redis.asyncio as aioredis
from fastapi import status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import AppException
from app.core.logging import get_logger
from app.schemas.health import HealthStatus

logger = get_logger(__name__)


class HealthService:
    """Service for checking application, database, and Redis health."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def check_app(self) -> HealthStatus:
        """Return basic application liveness status."""
        return HealthStatus(
            status="healthy",
            service=self.settings.APP_NAME,
            environment=self.settings.APP_ENV,
        )

    async def check_database(self, db: AsyncSession) -> HealthStatus:
        """Verify MySQL connectivity with a lightweight query."""
        try:
            await db.execute(text("SELECT 1"))
            return HealthStatus(status="healthy", service="mysql")
        except Exception as exc:
            logger.error("database_health_check_failed", error=str(exc))
            raise AppException(
                message="Database connection failed",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                error_code="DATABASE_UNAVAILABLE",
            ) from exc

    async def check_redis(self, redis_client: aioredis.Redis) -> HealthStatus:
        """Verify Redis connectivity with PING."""
        try:
            pong = await redis_client.ping()
            if not pong:
                raise RuntimeError("Redis PING returned False")
            return HealthStatus(status="healthy", service="redis")
        except Exception as exc:
            logger.error("redis_health_check_failed", error=str(exc))
            raise AppException(
                message="Redis connection failed",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                error_code="REDIS_UNAVAILABLE",
            ) from exc
