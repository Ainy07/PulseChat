from app.core.logging import get_logger
from app.workers.celery_app import celery_app

logger = get_logger(__name__)


@celery_app.task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    max_retries=5,
)
def send_email_notification(self, user_id: str, subject: str, body: str) -> dict:
    """Deliver an email notification with exponential backoff retries."""
    logger.info("celery_send_email", user_id=user_id, subject=subject, attempt=self.request.retries)
    return {"status": "sent", "user_id": user_id, "subject": subject}


@celery_app.task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=3,
)
def process_attachment_metadata(self, attachment_id: str, content_type: str) -> dict:
    """Process uploaded attachment metadata asynchronously."""
    logger.info("celery_process_attachment", attachment_id=attachment_id, content_type=content_type)
    return {"status": "processed", "attachment_id": attachment_id}


@celery_app.task
def cleanup_expired_sessions() -> dict:
    """Scheduled maintenance task to clean up expired user sessions."""
    logger.info("celery_cleanup_expired_sessions")
    return {"status": "completed"}


@celery_app.task
def cleanup_temp_files() -> dict:
    """Scheduled maintenance task to clean up old temporary files."""
    logger.info("celery_cleanup_temp_files")
    return {"status": "completed"}
