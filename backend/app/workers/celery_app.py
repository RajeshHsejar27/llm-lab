"""
Celery application factory.
Worker is started via: celery -A app.workers.celery_app worker --loglevel=info
"""
import os
from celery import Celery

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

celery_app = Celery(
    "llmlab",
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=["app.workers.fine_tune_task"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    worker_prefetch_multiplier=1,  # one heavy GPU task at a time
    task_acks_late=True,
)
