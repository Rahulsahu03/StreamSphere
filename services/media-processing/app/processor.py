import json
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import List
from .config import settings


@dataclass
class ProbeResult:
    duration_seconds: int
    width: int
    height: int
    video_codec: str
    audio_codec: str
    mode: str


@dataclass
class RenditionOutput:
    quality: str
    width: int
    height: int
    bitrate_kbps: int
    codec: str
    format: str
    playlist_key: str
    size_bytes: int


QUALITY_LADDER = [
    {"quality": "360p", "width": 640, "height": 360, "bitrate_kbps": 800},
    {"quality": "720p", "width": 1280, "height": 720, "bitrate_kbps": 2500},
    {"quality": "1080p", "width": 1920, "height": 1080, "bitrate_kbps": 5000},
]


def probe_media(file_path: Path) -> ProbeResult:
    """Probe media file using ffprobe with safe list arguments, or clearly labeled mock fallback."""
    mode = settings.effective_mode()
    if mode == "ffmpeg" and file_path.exists():
        cmd = [
            "ffprobe",
            "-v", "quiet",
            "-print_format", "json",
            "-show_format",
            "-show_streams",
            str(file_path),
        ]
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=settings.FFMPEG_TIMEOUT_SECONDS,
            shell=False,
        )
        if proc.returncode == 0:
            data = json.loads(proc.stdout or "{}")
            fmt = data.get("format", {})
            streams = data.get("streams", [])
            v_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
            a_stream = next((s for s in streams if s.get("codec_type") == "audio"), {})
            return ProbeResult(
                duration_seconds=max(1, int(float(fmt.get("duration", 10)))),
                width=int(v_stream.get("width", 1280)),
                height=int(v_stream.get("height", 720)),
                video_codec=str(v_stream.get("codec_name", "h264")),
                audio_codec=str(a_stream.get("codec_name", "aac")),
                mode="ffmpeg",
            )

    # Clearly labeled mock mode fallback when FFmpeg/FFprobe is unavailable or synthetic file is used
    return ProbeResult(
        duration_seconds=120,
        width=1920,
        height=1080,
        video_codec="h264",
        audio_codec="aac",
        mode="mock",
    )


def select_target_ladder(source_height: int) -> List[dict]:
    """Only transcode up to source resolution (no upscaling)."""
    selected = [q for q in QUALITY_LADDER if q["height"] <= max(source_height, 360)]
    return selected or [QUALITY_LADDER[0]]


def generate_thumbnail(source_path: Path, output_path: Path, timestamp_sec: int = 5) -> str:
    """Generate thumbnail via FFmpeg or deterministic SVG placeholder in mock mode."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    mode = settings.effective_mode()
    if mode == "ffmpeg" and source_path.exists():
        cmd = [
            "ffmpeg",
            "-y",
            "-ss", str(max(0, timestamp_sec)),
            "-i", str(source_path),
            "-vframes", "1",
            "-vf", "scale=1280:720:force_original_aspect_ratio=decrease",
            str(output_path),
        ]
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=settings.FFMPEG_TIMEOUT_SECONDS,
            shell=False,
        )
        if proc.returncode == 0 and output_path.exists():
            return "ffmpeg"

    # Mock mode synthetic thumbnail
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">'
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0%" stop-color="#0a0e1a"/><stop offset="100%" stop-color="#3b0764"/>'
        '</linearGradient></defs>'
        '<rect width="1280" height="720" fill="url(#g)"/>'
        '<text x="640" y="360" fill="#22d3ee" font-family="sans-serif" font-size="42" text-anchor="middle">'
        'StreamSphere Synthetic Thumbnail (Mock Mode)</text></svg>'
    )
    output_path.write_text(svg, encoding="utf-8")
    return "mock"


def transcode_hls_renditions(
    source_path: Path,
    output_base_dir: Path,
    asset_id: str,
    source_height: int,
) -> tuple[list[RenditionOutput], str]:
    """Transcode to HLS renditions (360p/720p/1080p) using FFmpeg or mock HLS generator."""
    ladder = select_target_ladder(source_height)
    mode = settings.effective_mode()
    renditions: list[RenditionOutput] = []

    for tier in ladder:
        quality = tier["quality"]
        out_dir = output_base_dir / asset_id / quality
        out_dir.mkdir(parents=True, exist_ok=True)
        playlist_file = out_dir / "stream.m3u8"
        playlist_key = f"hls/{asset_id}/{quality}/stream.m3u8"

        used_ffmpeg = False
        if mode == "ffmpeg" and source_path.exists():
            cmd = [
                "ffmpeg",
                "-y",
                "-i", str(source_path),
                "-vf", f"scale={tier['width']}:{tier['height']}:force_original_aspect_ratio=decrease",
                "-c:v", "libx264",
                "-b:v", f"{tier['bitrate_kbps']}k",
                "-c:a", "aac",
                "-hls_time", "4",
                "-hls_playlist_type", "vod",
                "-hls_segment_filename", str(out_dir / "seg_%03d.ts"),
                str(playlist_file),
            ]
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=settings.FFMPEG_TIMEOUT_SECONDS,
                shell=False,
            )
            used_ffmpeg = proc.returncode == 0 and playlist_file.exists()

        if not used_ffmpeg:
            # Clearly labeled mock HLS output for environments without FFmpeg
            m3u8_content = (
                "#EXTM3U\n"
                "#EXT-X-VERSION:3\n"
                "#EXT-X-TARGETDURATION:6\n"
                "#EXT-X-MEDIA-SEQUENCE:0\n"
                "#EXTINF:6.0,\n"
                "seg_000.ts\n"
                "#EXT-X-ENDLIST\n"
            )
            playlist_file.write_text(m3u8_content, encoding="utf-8")
            (out_dir / "seg_000.ts").write_bytes(b"\x47\x40\x00\x10" * 64)

        size_bytes = sum(f.stat().st_size for f in out_dir.iterdir() if f.is_file())
        renditions.append(
            RenditionOutput(
                quality=quality,
                width=tier["width"],
                height=tier["height"],
                bitrate_kbps=tier["bitrate_kbps"],
                codec="h264",
                format="hls",
                playlist_key=playlist_key,
                size_bytes=size_bytes,
            )
        )

    return renditions, ("ffmpeg" if mode == "ffmpeg" else "mock")
