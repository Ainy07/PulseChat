from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.db.session import get_db
from app.main import app
from app.redis.client import get_redis_client


@pytest.mark.asyncio
async def test_health_check():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "healthy"
    assert body["data"]["service"] == "PulseChat"


@pytest.mark.asyncio
async def test_database_health_check_success():
    mock_db = AsyncMock()
    mock_db.execute = AsyncMock(return_value=MagicMock())

    async def override_get_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_get_db
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/health/database")
        assert response.status_code == 200
        body = response.json()
        assert body["success"] is True
        assert body["data"]["status"] == "healthy"
        assert body["data"]["service"] == "postgresql"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_database_health_check_failure():
    mock_db = AsyncMock()
    mock_db.execute = AsyncMock(side_effect=RuntimeError("connection refused"))

    async def override_get_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_get_db
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/health/database")
        assert response.status_code == 503
        body = response.json()
        assert body["success"] is False
        assert body["error"]["code"] == "DATABASE_UNAVAILABLE"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_redis_health_check_success():
    mock_redis = AsyncMock()
    mock_redis.ping = AsyncMock(return_value=True)

    app.dependency_overrides[get_redis_client] = lambda: mock_redis
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/health/redis")
        assert response.status_code == 200
        body = response.json()
        assert body["success"] is True
        assert body["data"]["status"] == "healthy"
        assert body["data"]["service"] == "redis"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_redis_health_check_failure():
    mock_redis = AsyncMock()
    mock_redis.ping = AsyncMock(side_effect=RuntimeError("redis down"))

    app.dependency_overrides[get_redis_client] = lambda: mock_redis
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/health/redis")
        assert response.status_code == 503
        body = response.json()
        assert body["success"] is False
        assert body["error"]["code"] == "REDIS_UNAVAILABLE"
    finally:
        app.dependency_overrides.clear()
