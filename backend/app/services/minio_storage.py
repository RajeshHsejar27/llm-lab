"""
MinIO / S3-compatible object storage for datasets and GGUF artifacts.
Falls back to local disk when MinIO is not reachable.
"""
import os
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

MINIO_ENDPOINT = os.environ.get("MINIO_ENDPOINT", "localhost:9000")
MINIO_ACCESS_KEY = os.environ.get("MINIO_ROOT_USER", "minioadmin")
MINIO_SECRET_KEY = os.environ.get("MINIO_ROOT_PASSWORD", "minioadmin")
DATASETS_BUCKET = "llmlab-datasets"
MODELS_BUCKET = "llmlab-models"

LOCAL_FALLBACK_DIR = Path("/tmp/llmlab/storage")


def _get_client():
    try:
        import boto3
        from botocore.config import Config

        client = boto3.client(
            "s3",
            endpoint_url=f"http://{MINIO_ENDPOINT}",
            aws_access_key_id=MINIO_ACCESS_KEY,
            aws_secret_access_key=MINIO_SECRET_KEY,
            config=Config(signature_version="s3v4"),
            region_name="us-east-1",
        )
        # Ensure buckets exist
        for bucket in (DATASETS_BUCKET, MODELS_BUCKET):
            try:
                client.head_bucket(Bucket=bucket)
            except Exception:
                client.create_bucket(Bucket=bucket)
        return client
    except Exception as e:
        logger.warning("MinIO unavailable (%s) — using local fallback", e)
        return None


def upload_dataset(job_id: int, content: bytes, filename: str) -> str:
    """Upload dataset bytes, return a storage key/path string."""
    key = f"{job_id}/{filename}"
    client = _get_client()
    if client:
        client.put_object(Bucket=DATASETS_BUCKET, Key=key, Body=content)
        return f"minio://{DATASETS_BUCKET}/{key}"
    # Local fallback
    path = LOCAL_FALLBACK_DIR / "datasets" / key
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    return str(path)


def download_dataset(storage_path: str) -> Path:
    """Download dataset to a local temp path and return the path."""
    local_dir = LOCAL_FALLBACK_DIR / "tmp_datasets"
    local_dir.mkdir(parents=True, exist_ok=True)

    if storage_path.startswith("minio://"):
        parts = storage_path[len("minio://"):].split("/", 1)
        bucket, key = parts[0], parts[1]
        filename = key.split("/")[-1]
        dest = local_dir / key.split("/")[0] / filename
        dest.parent.mkdir(parents=True,exist_ok=True)
        client = _get_client()
        if client:
            client.download_file(bucket, key, str(dest))
            return dest
        raise FileNotFoundError(f"MinIO not available for {storage_path}")
    # Local path
    return Path(storage_path)


def upload_artifact(job_id: int, local_path: Path) -> str:
    """Upload a GGUF or other artifact and return storage key."""
    key = f"{job_id}/{local_path.name}"
    client = _get_client()
    if client:
        client.upload_file(str(local_path), MODELS_BUCKET, key)
        return f"minio://{MODELS_BUCKET}/{key}"
    # Copy to local storage
    dest = LOCAL_FALLBACK_DIR / "models" / key
    dest.parent.mkdir(parents=True, exist_ok=True)
    import shutil
    shutil.copy2(local_path, dest)
    return str(dest)
