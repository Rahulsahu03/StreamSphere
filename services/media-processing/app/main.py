from datetime import datetime, timezone
from typing import Dict, List, Optional
from fastapi import Depends, FastAPI, HTTPException, status
from pydantic import BaseModel, Field

from .config import settings
from .processor import generate_thumbnail, probe_media, transcode_hls_renditions
from .security import resolve_safe_path, validate_media_metadata, verify_internal_secret

app = FastAPI(title="StreamSphere Media Processing Service", version="1.0.0")

# In-memory idempotent job registry (authoritative job state lives in PostgreSQL via API/Worker)
JOB_STORE: Dict[str, dict] = {}


class ProbeRequest(BaseModel):
    relative_path: str = Field(..., min_length=1, max_length=500)
    filename: str = Field(..., min_length=1, max_length=255)
    mime_type: str = Field(..., min_length=3, max_length=100)
    file_size_bytes: int = Field(..., gt=0)


class ProcessRequest(BaseModel):
    job_id: str = Field(..., min_length=1, max_length=128)
    idempotency_key: str = Field(..., min_length=4, max_length=128)
    asset_id: str = Field(..., min_length=1, max_length=128)
    source_relative_path: str = Field(..., min_length=1, max_length=500)
    filename: str = Field(..., min_length=1, max_length=255)
    mime_type: str = Field(..., min_length=3, max_length=100)
    file_size_bytes: int = Field(..., gt=0)
    simulate_failure: bool = False


class RenditionDTO(BaseModel):
    quality: str
    width: int
    height: int
    bitrate_kbps: int
    codec: str
    format: str
    playlist_key: str
    size_bytes: int


class ProcessResponse(BaseModel):
    job_id: str
    idempotency_key: str
    status: str
    mode: str
    duration_seconds: int
    width: int
    height: int
    video_codec: str
    audio_codec: str
    thumbnail_key: str
    renditions: List[RenditionDTO]
    completed_at: str


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": settings.SERVICE_NAME,
        "mode": settings.effective_mode(),
        "ffmpeg_available": settings.has_ffmpeg(),
    }


@app.get("/ready")
def ready():
    settings.STORAGE_ROOT.mkdir(parents=True, exist_ok=True)
    return {"status": "ready", "storage_root": str(settings.STORAGE_ROOT)}


@app.post("/api/v1/probe", dependencies=[Depends(verify_internal_secret)])
def probe_endpoint(req: ProbeRequest):
    validate_media_metadata(req.filename, req.mime_type, req.file_size_bytes)
    safe_path = resolve_safe_path(settings.STORAGE_ROOT, req.relative_path)
    result = probe_media(safe_path)
    return {
        "duration_seconds": result.duration_seconds,
        "width": result.width,
        "height": result.height,
        "video_codec": result.video_codec,
        "audio_codec": result.audio_codec,
        "mode": result.mode,
    }


@app.post(
    "/api/v1/process",
    response_model=ProcessResponse,
    dependencies=[Depends(verify_internal_secret)],
)
def process_media_job(req: ProcessRequest):
    # Retry-safe idempotency check
    existing = JOB_STORE.get(req.idempotency_key)
    if existing and existing.get("status") == "COMPLETED":
        return existing

    validate_media_metadata(req.filename, req.mime_type, req.file_size_bytes)
    source_path = resolve_safe_path(settings.STORAGE_ROOT, req.source_relative_path)

    if req.simulate_failure:
        JOB_STORE[req.idempotency_key] = {
            "job_id": req.job_id,
            "idempotency_key": req.idempotency_key,
            "status": "FAILED",
            "error": "Simulated transcoding failure",
        }
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "TRANSCODE_FAILED", "message": "Simulated transcoding failure"},
        )

    probe = probe_media(source_path)
    thumb_rel = f"thumbnails/{req.asset_id}/primary.svg"
    thumb_path = resolve_safe_path(settings.STORAGE_ROOT, thumb_rel)
    generate_thumbnail(source_path, thumb_path, timestamp_sec=5)

    hls_root = resolve_safe_path(settings.STORAGE_ROOT, "hls")
    renditions, mode = transcode_hls_renditions(
        source_path=source_path,
        output_base_dir=hls_root,
        asset_id=req.asset_id,
        source_height=probe.height,
    )

    response = {
        "job_id": req.job_id,
        "idempotency_key": req.idempotency_key,
        "status": "COMPLETED",
        "mode": mode,
        "duration_seconds": probe.duration_seconds,
        "width": probe.width,
        "height": probe.height,
        "video_codec": probe.video_codec,
        "audio_codec": probe.audio_codec,
        "thumbnail_key": thumb_rel,
        "renditions": [
            {
                "quality": r.quality,
                "width": r.width,
                "height": r.height,
                "bitrate_kbps": r.bitrate_kbps,
                "codec": r.codec,
                "format": r.format,
                "playlist_key": r.playlist_key,
                "size_bytes": r.size_bytes,
            }
            for r in renditions
        ],
        "completed_at": datetime.now(timezone.utc).isoformat(),
    }
    JOB_STORE[req.idempotency_key] = response
    return response


@app.get("/api/v1/jobs/{idempotency_key}", dependencies=[Depends(verify_internal_secret)])
def get_job_status(idempotency_key: str):
    job = JOB_STORE.get(idempotency_key)
    if not job:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Job not found"})
    return job
