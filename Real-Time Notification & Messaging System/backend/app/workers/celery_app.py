from celery import Celery
from celery.schedules import crontab

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "pulsechat",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    task_time_limit=300,
    task_soft_time_limit=240,
    task_routes={
        "app.workers.tasks.send_email_notification": {"queue": "notifications"},
        "app.workers.tasks.process_attachment_metadata": {"queue": "attachments"},
        "app.workers.tasks.cleanup_expired_sessions": {"queue": "maintenance"},
        "app.workers.tasks.cleanup_temp_files": {"queue": "maintenance"},
    },
    beat_schedule={
        "cleanup-expired-sessions-hourly": {
            "task": "app.workers.tasks.cleanup_expired_sessions",
            "schedule": crontab(minute=0),
        },
        "cleanup-temp-files-daily": {
            "task": "app.workers.tasks.cleanup_temp_files",
            "schedule": crontab(hour=3, minute=0),
        },
    },
)
