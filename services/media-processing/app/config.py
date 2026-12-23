import os
import shutil
from pathlib import Path


class Settings:
    SERVICE_NAME: str = "streamsphere-media-processing"
    INTERNAL_SERVICE_SECRET: str = os.getenv(
        "INTERNAL_SERVICE_SECRET", "dev-internal-service-secret-32chars"
    )
    STORAGE_ROOT: Path = Path(os.getenv("LOCAL_STORAGE_PATH", "./storage")).resolve()
    MAX_FILE_SIZE_BYTES: int = int(os.getenv("MAX_MEDIA_FILE_SIZE", str(2 * 1024 * 1024 * 1024)))
    FFMPEG_TIMEOUT_SECONDS: int = int(os.getenv("FFMPEG_TIMEOUT_SECONDS", "120"))
    # auto | ffmpeg | mock
    PROCESSING_MODE: str = os.getenv("MEDIA_PROCESSING_MODE", "auto").lower()

    ALLOWED_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".ts"}
    ALLOWED_MIME_TYPES = {
        "video/mp4",
        "video/quicktime",
        "video/x-matroska",
        "video/webm",
        "video/mp2t",
    }

    @classmethod
    def has_ffmpeg(cls) -> bool:
        return shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None

    @classmethod
    def effective_mode(cls) -> str:
        if cls.PROCESSING_MODE == "mock":
            return "mock"
        if cls.PROCESSING_MODE == "ffmpeg":
            return "ffmpeg" if cls.has_ffmpeg() else "mock"
        return "ffmpeg" if cls.has_ffmpeg() else "mock"


settings = Settings()
