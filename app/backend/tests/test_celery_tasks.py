from app.workers.celery_app import celery_app
from app.workers.tasks import (
    cleanup_expired_sessions,
    cleanup_temp_files,
    process_attachment_metadata,
    send_email_notification,
)


def test_celery_queues_and_beat_schedule_configured():
    assert "cleanup-expired-sessions-hourly" in celery_app.conf.beat_schedule
    assert "cleanup-temp-files-daily" in celery_app.conf.beat_schedule
    assert celery_app.conf.task_acks_late is True


def test_celery_tasks_execute_synchronously():
    res1 = send_email_notification("user-1", "Welcome", "Hello!")
    assert res1["status"] == "sent"

    res2 = process_attachment_metadata("att-1", "image/png")
    assert res2["status"] == "processed"

    assert cleanup_expired_sessions()["status"] == "completed"
    assert cleanup_temp_files()["status"] == "completed"
