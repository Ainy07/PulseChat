import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.models.receipt import MessageReceipt
from app.repositories.receipt_repository import ReceiptRepository


@pytest.mark.asyncio
async def test_receipt_upsert_transitions_sent_to_delivered_to_read():
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    repo = ReceiptRepository(mock_db)
    msg_id = uuid.uuid4()
    user_id = uuid.uuid4()

    # First call: no existing receipt -> creates DELIVERED
    repo.get_receipt = AsyncMock(return_value=None)
    r1 = await repo.upsert_status(msg_id, user_id, "DELIVERED")
    assert r1.status == "DELIVERED"
    assert r1.delivered_at is not None
    assert r1.read_at is None

    # Second call: existing DELIVERED -> upgrades to READ
    existing = MessageReceipt(message_id=msg_id, user_id=user_id, status="DELIVERED")
    repo.get_receipt = AsyncMock(return_value=existing)
    r2 = await repo.upsert_status(msg_id, user_id, "READ")
    assert r2.status == "READ"
    assert r2.read_at is not None


@pytest.mark.asyncio
async def test_unread_count_requires_auth():
    conv_id = uuid.uuid4()
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get(f"/api/v1/conversations/{conv_id}/unread-count")
    assert response.status_code == 401
