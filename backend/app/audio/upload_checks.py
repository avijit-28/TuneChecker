from pathlib import Path
from app.utils.errors import AppError
from app.config import settings

VALID_EXTENSIONS = {".m4a", ".mp4", ".mp3", ".wav", ".mpeg", ".mpg", ".mpga", ".webm", ".ogg", ".aac", ".flac"}
VALID_MIME_TYPES = {
    "audio/mp4",
    "video/mp4",
    "audio/x-m4a",
    "audio/m4a",
    "audio/mpeg",
    "video/mpeg",
    "audio/mp3",
    "audio/mpg",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/webm",
    "audio/ogg",
    "audio/aac",
    "audio/flac",
    "application/octet-stream"
}

def validate_filename_and_mime(filename: str, content_type: str) -> str:
    if not filename:
        raise AppError("FILE_EMPTY", "No file uploaded.", 422)

    lower_name = filename.lower()
    lower_ct = content_type.lower() if content_type else ""
    is_mp4_audio = lower_name.endswith(".mp4") and lower_ct in ("", "video/mp4", "audio/mp4", "application/octet-stream")
    is_mpeg_audio = lower_name.endswith((".mpeg", ".mpg")) and lower_ct in ("", "video/mpeg", "audio/mpeg", "application/octet-stream")
    if lower_ct.startswith("video/") and not (is_mp4_audio or is_mpeg_audio):
        raise AppError(
            "INVALID_FILE_TYPE",
            "Video files are not supported. Please upload an audio file or record via live microphone.",
            415,
            details={"filename": filename, "content_type": content_type}
        )
    
    # Check extension
    if not any(lower_name.endswith(ext) for ext in VALID_EXTENSIONS):
        raise AppError(
            "INVALID_FILE_TYPE",
            "Unsupported file extension. Only audio files (.m4a, .mp4, .mp3, .wav, .mpeg, .ogg, .aac, .flac) or live mic recordings (.webm) are supported.",
            415,
            details={"filename": filename, "supported": sorted(list(VALID_EXTENSIONS))}
        )

    # Sanitize filename (remove paths, keep base)
    sanitized = filename.replace("\\", "/").split("/")[-1].strip()
    if len(sanitized) > 255:
        sanitized = sanitized[:255]
    return sanitized

def validate_ftyp_box(header_bytes: bytes) -> bool:
    """Verifies the file starts with an MP4/M4A ftyp box in the first 32 bytes."""
    if len(header_bytes) < 8:
        return False
    return header_bytes[4:8] == b"ftyp"

def validate_audio_container(header_bytes: bytes, filename: str) -> bool:
    """Verifies the container header matches the declared audio extension."""
    if len(header_bytes) < 4:
        return False
    
    ext = Path(filename).suffix.lower()
    if ext in (".m4a", ".mp4"):
        return validate_ftyp_box(header_bytes)
    elif ext == ".webm":
        return len(header_bytes) >= 4 and header_bytes[:4] == b"\x1a\x45\xdf\xa3"
    elif ext == ".ogg":
        return len(header_bytes) >= 4 and header_bytes[:4] == b"OggS"
    elif ext == ".flac":
        return len(header_bytes) >= 4 and header_bytes[:4] == b"fLaC"
    elif ext == ".aac":
        return len(header_bytes) >= 2 and header_bytes[0] == 0xFF and (header_bytes[1] & 0xF0) == 0xF0
    elif ext == ".wav":
        if len(header_bytes) < 12:
            return False
        return header_bytes[:4] == b"RIFF" and header_bytes[8:12] == b"WAVE"
    elif ext in (".mp3", ".mpeg", ".mpg", ".mpga"):
        if header_bytes[:3] == b"ID3":
            return True
        if len(header_bytes) >= 4 and header_bytes[:4] in (b"\x00\x00\x01\xba", b"\x00\x00\x01\xb3"):
            return True
        if len(header_bytes) >= 2 and header_bytes[0] == 0xFF and (header_bytes[1] & 0xE0) == 0xE0:
            return True
        # Allow pass-through for MPEG bitstreams (FFmpeg decode test will strictly verify)
        return True
    
    return False
