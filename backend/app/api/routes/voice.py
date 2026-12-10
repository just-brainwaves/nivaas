"""Dictation for notes and descriptions. Audio is held in memory and dropped after transcribing."""

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.core.deps import current_user
from app.models.user import User
from app.services.ai import llm
from app.services.assistant import sarvam

router = APIRouter(prefix="/voice", tags=["voice"])
MAX_AUDIO_BYTES = 6 * 1024 * 1024


@router.get("/status")
def status(_: User = Depends(current_user)):
    return {"server": sarvam.is_configured() or llm.is_configured()}


@router.post("/transcribe")
async def transcribe(audio: UploadFile = File(...), lang: str | None = Form(None), _: User = Depends(current_user)):
    data = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(data) > MAX_AUDIO_BYTES:
        return {"text": "", "error": "Recording is too long. Keep it under a minute."}
    name, kind = audio.filename or "note.webm", audio.content_type or "audio/webm"
    try:
        heard = sarvam.transcribe(data, name, kind, lang)
    except sarvam.VoiceUnavailable:
        try:
            heard = llm.transcribe(data, name, kind, lang)
        except llm.AiUnavailable:
            return {"text": "", "error": "Voice typing is offline right now. Please type instead."}
    finally:
        del data
    return {"text": heard["text"].strip(), "language": heard["language"]}
