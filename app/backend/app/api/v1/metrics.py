from fastapi import APIRouter
from fastapi.responses import PlainTextResponse

from app.ws.manager import ws_manager

router = APIRouter(tags=["Monitoring"])


@router.get("/metrics", response_class=PlainTextResponse)
async def prometheus_metrics() -> str:
    """Expose Prometheus-compatible application metrics."""
    active_ws = ws_manager.active_connection_count()
    lines = [
        "# HELP pulsechat_ws_active_connections Current active WebSocket connections",
        "# TYPE pulsechat_ws_active_connections gauge",
        f"pulsechat_ws_active_connections {active_ws}",
    ]
    return "\n".join(lines) + "\n"
