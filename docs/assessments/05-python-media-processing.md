# Assessment 05 – Python Media Processing
- **Objective**: FastAPI media validation, FFprobe metadata extraction, FFmpeg thumbnailing & 360p/720p/1080p HLS transcoding with retry-safe idempotency.
- **Implementation**: `services/media-processing/app/main.py`, `processor.py`, `security.py`, `benchmark.py`.
- **Test**: `pytest services/media-processing/tests -c services/media-processing/pytest.ini -v`.
- **Limitations**: Uses clearly labeled `mock` mode locally when `ffmpeg` is absent; real FFmpeg is installed in `docker/media-processing.Dockerfile`.
