from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require
from app.core.errors import forbidden
from app.core.lookup import get_or_404
from app.models.assistant import AssistantAction, AssistantMessage
from app.models.user import User
from app.services import audit
from app.services.assistant import actions, language, replies, sarvam, service
from app.services.assistant.phrases import SUGGESTIONS

router = APIRouter(prefix="/assistant", tags=["assistant"])
owner = require("assistant.use")

MAX_AUDIO_BYTES = 6 * 1024 * 1024


class AskIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: str | None = None


class SpeakIn(BaseModel):
    text: str = Field(min_length=1, max_length=1500)
    lang: str = "en"


class ConfirmIn(BaseModel):
    body: str | None = None
    lang: str = "en"


@router.get("/status")
def status(_: User = Depends(owner)):
    return {"voice": sarvam.is_configured(), "languages": list(language.SUPPORTED), "suggestions": SUGGESTIONS}


@router.post("/ask")
def ask(body: AskIn, db: Session = Depends(get_db), user: User = Depends(owner)):
    return service.handle(db, user, body.text, body.lang)


@router.post("/voice")
async def voice(
    audio: UploadFile = File(...), lang: str | None = Form(None),
    db: Session = Depends(get_db), user: User = Depends(owner),
):
    """Speech in, answer out. The recording is held in memory only."""
    data = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(data) > MAX_AUDIO_BYTES:
        return {"error": "Recording is too long. Please keep it under a minute."}
    try:
        heard = sarvam.transcribe(data, audio.filename or "voice.webm", audio.content_type or "audio/webm", lang)
    except sarvam.VoiceUnavailable:
        fallback = lang if lang in language.SUPPORTED else "en"
        return {"error": replies.say("voice.offline", fallback), "fallback": True}
    finally:
        del data
    if not heard["text"].strip():
        fallback = heard["language"] if heard["language"] in language.SUPPORTED else (lang or "en")
        return {"transcript": "", **service.payload(replies.say("unclear", fallback), fallback, "unclear", None)}
    return {"transcript": heard["text"], **service.handle(db, user, heard["text"], heard["language"] or lang)}


@router.post("/speak")
def speak(body: SpeakIn, _: User = Depends(owner)):
    try:
        return {"audio": sarvam.speak(body.text, body.lang), "format": "wav"}
    except sarvam.VoiceUnavailable:
        return {"audio": None, "fallback": True}


@router.post("/actions/{action_id}/confirm")
def confirm(action_id: int, body: ConfirmIn, db: Session = Depends(get_db), user: User = Depends(owner)):
    action = get_or_404(db, AssistantAction, action_id, "Action")
    if action.user_id != user.id:
        raise forbidden()
    summary = actions.execute(db, user, action, body.body)
    reply = replies.say("action.done", body.lang, summary=summary)
    db.add(AssistantMessage(user_id=user.id, role="assistant", text=reply, lang=body.lang, intent="action_done"))
    db.commit()
    return {"reply": reply, "result": action.result}


@router.post("/actions/{action_id}/cancel")
def cancel(action_id: int, body: ConfirmIn, db: Session = Depends(get_db), user: User = Depends(owner)):
    action = get_or_404(db, AssistantAction, action_id, "Action")
    if action.user_id != user.id:
        raise forbidden()
    if action.status == "pending":
        action.status = "cancelled"
        audit.record(db, user, "cancel", "assistant_action", action.id, via="assistant")
    reply = replies.say("action.cancelled", body.lang)
    db.commit()
    return {"reply": reply}


@router.get("/history")
def history(limit: int = 60, db: Session = Depends(get_db), user: User = Depends(owner)):
    rows = db.scalars(
        select(AssistantMessage).where(AssistantMessage.user_id == user.id).order_by(AssistantMessage.at.desc(), AssistantMessage.id.desc()).limit(limit)
    ).all()
    return [
        {"id": m.id, "role": m.role, "text": m.text, "lang": m.lang, "intent": m.intent, "at": m.at, **(m.payload or {})}
        for m in reversed(rows)
    ]


@router.delete("/history")
def clear_history(db: Session = Depends(get_db), user: User = Depends(owner)):
    db.execute(delete(AssistantMessage).where(AssistantMessage.user_id == user.id))
    audit.record(db, user, "clear", "assistant_history", None, via="assistant")
    db.commit()
    return {"ok": True}
