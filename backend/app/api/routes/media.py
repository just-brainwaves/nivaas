"""Photos and videos uploaded straight from a phone or computer.

Files are checked by their actual bytes, not the name the browser sends,
saved under a random name and served back read only.
"""

import secrets
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.deps import require
from app.core.errors import bad_request
from app.models.user import User

router = APIRouter(prefix="/media", tags=["media"])
uploader = require("properties.edit")

# (signature check, extension, media type, kind)
KINDS = [
    (lambda b: b[:3] == b"\xff\xd8\xff", "jpg", "image/jpeg", "image"),
    (lambda b: b[:8] == b"\x89PNG\r\n\x1a\n", "png", "image/png", "image"),
    (lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP", "webp", "image/webp", "image"),
    (lambda b: b[:6] in (b"GIF87a", b"GIF89a"), "gif", "image/gif", "image"),
    (lambda b: b[4:8] == b"ftyp" and b[8:12] in (b"heic", b"heix", b"mif1", b"heim", b"hevc"), "heic", "image/heic", "image"),
    (lambda b: b[4:8] == b"ftyp" and b[8:10] == b"qt", "mov", "video/quicktime", "video"),
    (lambda b: b[4:8] == b"ftyp", "mp4", "video/mp4", "video"),
    (lambda b: b[:4] == b"\x1a\x45\xdf\xa3", "webm", "video/webm", "video"),
]
TYPES = {ext: mime for _, ext, mime, _ in KINDS}


def _folder() -> Path:
    path = Path(settings.media_dir).resolve()
    path.mkdir(parents=True, exist_ok=True)
    return path


@router.post("", status_code=201)
async def upload(file: UploadFile = File(...), _: User = Depends(uploader)):
    limit = settings.max_video_mb * 1024 * 1024
    data = await file.read(limit + 1)
    match = next((k for k in KINDS if k[0](data[:16])), None)
    if not match:
        raise bad_request("Only photos (JPG, PNG, WEBP, HEIC) and videos (MP4, MOV, WEBM) can be uploaded")
    _, ext, mime, kind = match
    cap = (settings.max_image_mb if kind == "image" else settings.max_video_mb) * 1024 * 1024
    if len(data) > cap:
        raise bad_request(f"{'Photo' if kind == 'image' else 'Video'} is too large. Keep it under {cap // (1024 * 1024)} MB")
    name = f"{secrets.token_urlsafe(12)}.{ext}"
    (_folder() / name).write_bytes(data)
    return {"url": f"/api/media/{name}", "kind": kind, "type": mime, "size": len(data)}


@router.get("/{name}")
def serve(name: str):
    ext = name.rsplit(".", 1)[-1].lower()
    folder = _folder()
    path = (folder / name).resolve()
    if ext not in TYPES or path.parent != folder or not path.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(path, media_type=TYPES[ext], headers={"Cache-Control": "public, max-age=31536000, immutable"})
