import io
import os
import tempfile
from minio import Minio
from .config import settings

_client: Minio | None = None


def get_minio() -> Minio:
    global _client
    if _client is None:
        _client = Minio(
            settings.minio_endpoint,
            access_key=settings.minio_root_user,
            secret_key=settings.minio_root_password,
            secure=False,
        )
    return _client


def download_recording(conference_id: str) -> str:
    client = get_minio()
    object_name = f"recordings/{conference_id}.webm"
    tmp = tempfile.NamedTemporaryFile(suffix=".webm", delete=False)
    client.fget_object("recordings", object_name, tmp.name)
    return tmp.name


def upload_recording(conference_id: str, data: bytes) -> None:
    client = get_minio()
    client.put_object(
        "recordings",
        f"recordings/{conference_id}.webm",
        io.BytesIO(data),
        length=len(data),
        content_type="audio/webm",
    )


def delete_recording(conference_id: str) -> None:
    client = get_minio()
    try:
        client.remove_object("recordings", f"recordings/{conference_id}.webm")
    except Exception as e:
        print(f"Failed to delete recording {conference_id}: {e}")
