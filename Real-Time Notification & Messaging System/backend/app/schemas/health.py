from pydantic import BaseModel


class HealthStatus(BaseModel):
    """Health check status payload."""

    status: str
    service: str
    environment: str | None = None
