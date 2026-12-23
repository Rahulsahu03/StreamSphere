from pathlib import Path
from fastapi import Header, HTTPException, status
from .config import settings


def verify_internal_secret(x_internal_service_key: str | None = Header(default=None)) -> None:
    if not x_internal_service_key or x_internal_service_key != settings.INTERNAL_SERVICE_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Invalid internal service key"},
        )


def resolve_safe_path(base_dir: Path, relative_path: str) -> Path:
    """Resolve a user/API-supplied relative path safely inside base_dir, preventing path traversal."""
    if not relative_path or "\x00" in relative_path:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_PATH", "message": "Invalid file path"},
        )
    candidate = (base_dir / relative_path).resolve()
    base_resolved = base_dir.resolve()
    try:
        candidate.relative_to(base_resolved)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "PATH_TRAVERSAL_BLOCKED", "message": "Path traversal is not permitted"},
        ) from exc
    return candidate


def validate_media_metadata(filename: str, mime_type: str, file_size_bytes: int) -> None:
    ext = Path(filename).suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "INVALID_MEDIA", "message": f"Unsupported file extension: {ext}"},
        )
    if mime_type not in settings.ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "INVALID_MEDIA", "message": f"Unsupported MIME type: {mime_type}"},
        )
    if file_size_bytes <= 0 or file_size_bytes > settings.MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "INVALID_MEDIA", "message": "File size out of allowed bounds"},
        )
