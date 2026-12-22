from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.attachments import router as attachments_router
from app.api.v1.auth import router as auth_router
from app.api.v1.conversations import router as conversations_router
from app.api.v1.health import router as health_router
from app.api.v1.messages import router as messages_router
from app.api.v1.metrics import router as metrics_router
from app.api.v1.notifications import router as notifications_router
from app.api.v1.search import router as search_router
from app.api.v1.sync import router as sync_router
from app.api.v1.users import router as users_router
from app.api.v1.ws import router as ws_router

api_v1_router = APIRouter()
api_v1_router.include_router(health_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(users_router)
api_v1_router.include_router(conversations_router)
api_v1_router.include_router(messages_router)
api_v1_router.include_router(notifications_router)
api_v1_router.include_router(attachments_router)
api_v1_router.include_router(search_router)
api_v1_router.include_router(sync_router)
api_v1_router.include_router(admin_router)
api_v1_router.include_router(metrics_router)
api_v1_router.include_router(ws_router)
