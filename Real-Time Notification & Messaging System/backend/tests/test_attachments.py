import io
import uuid
from unittest.mock import AsyncMock

import pytest
from fastapi import UploadFile
from httpx import ASGITransport, AsyncClient

from app.core.exceptions import AppException
from app.main import app
from app.services.file_service import FileService


@pytest.mark.asyncio
async def test_attachments_require_auth():
    att_id = uuid.uuid4()
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get(f"/api/v1/attachments/{att_id}/download")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_file_service_rejects_path_traversal():
    service = FileService(AsyncMock())
    with pytest.raises(AppException) as exc:
        service._safe_storage_path("../../etc/passwd")
    assert exc.value.error_code == "INVALID_FILE_PATH"


@pytest.mark.asyncio
async def test_file_service_rejects_unsupported_extension():
    service = FileService(AsyncMock())
    service.conv_repo.get_member = AsyncMock(return_value=object())

    fake_file = UploadFile(
        filename="malware.exe",
        file=io.BytesIO(b"MZ"),
        headers={"content-type": "application/x-msdownload"},
    )
    with pytest.raises(AppException) as exc:
        await service.upload(uuid.uuid4(), uuid.uuid4(), fake_file)
    assert exc.value.error_code == "UNSUPPORTED_FILE_TYPE"
