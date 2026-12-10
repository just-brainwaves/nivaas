"""Vaastu AI: streaming agent chat with saved conversations, plus AI helpers used across the app."""

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.core.deps import current_user, require
from app.core.errors import bad_request, forbidden
from app.core.lookup import get_or_404
from app.models.assistant import AiConversation, AiMessage, AssistantAction
from app.models.user import User
from app.services import audit
from app.services.ai import agent, helpers, llm
from app.services.assistant import actions

router = APIRouter(prefix="/ai", tags=["ai"])
chatter = require("assistant.use")


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: int | None = None
    lang: str | None = None


class ConvoPatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    pinned: bool | None = None


class TextIn(BaseModel):
    text: str = Field(min_length=2, max_length=4000)


class FactsIn(BaseModel):
    facts: dict
    tone: str = "professional"


class ResolveIn(BaseModel):
    body: str | None = None


def _mine(db: Session, user: User, convo_id: int) -> AiConversation:
    convo = get_or_404(db, AiConversation, convo_id, "Conversation")
    if convo.user_id != user.id:
        raise forbidden()
    return convo


def _guard() -> None:
    if not llm.is_configured():
        raise bad_request("Vaastu AI is not set up yet. Add OPENAI_API_KEY on the server.")


@router.get("/status")
def status(_: User = Depends(current_user)):
    return {"enabled": llm.is_configured(), "model": settings.openai_model}


@router.get("/conversations")
def conversations(db: Session = Depends(get_db), user: User = Depends(chatter)):
    rows = db.scalars(select(AiConversation).where(AiConversation.user_id == user.id)
                      .order_by(AiConversation.pinned.desc(), AiConversation.updated_at.desc()).limit(200)).all()
    return [{"id": c.id, "title": c.title, "pinned": c.pinned, "updated_at": c.updated_at} for c in rows]


@router.get("/conversations/{convo_id}")
def conversation(convo_id: int, db: Session = Depends(get_db), user: User = Depends(chatter)):
    convo = _mine(db, user, convo_id)
    turns = agent.transcript(db, convo)
    ids = [p["block"]["id"] for t in turns for p in t.get("parts", []) if p["kind"] == "block" and p["block"].get("type") == "action"]
    if ids:
        states = {a.id: a for a in db.scalars(select(AssistantAction).where(AssistantAction.id.in_(ids)))}
        for t in turns:
            for p in t.get("parts", []):
                block = p.get("block") or {}
                if block.get("type") == "action" and (a := states.get(block["id"])):
                    block["status"] = a.status
                    block["result"] = a.result
    return {"id": convo.id, "title": convo.title, "pinned": convo.pinned, "turns": turns}


@router.patch("/conversations/{convo_id}")
def rename(convo_id: int, body: ConvoPatch, db: Session = Depends(get_db), user: User = Depends(chatter)):
    convo = _mine(db, user, convo_id)
    if body.title is not None:
        convo.title = body.title.strip()
    if body.pinned is not None:
        convo.pinned = body.pinned
    db.commit()
    return {"id": convo.id, "title": convo.title, "pinned": convo.pinned}


@router.delete("/conversations/{convo_id}")
def remove(convo_id: int, db: Session = Depends(get_db), user: User = Depends(chatter)):
    convo = _mine(db, user, convo_id)
    db.query(AiMessage).filter(AiMessage.conversation_id == convo.id).delete()
    db.delete(convo)
    audit.record(db, user, "delete", "ai_conversation", convo_id)
    db.commit()
    return {"ok": True}


@router.post("/chat")
def chat(body: ChatIn, db: Session = Depends(get_db), user: User = Depends(chatter)):
    """Streams Server Sent Events: conversation, text, tool, block, break, error, done."""
    if body.conversation_id:
        _mine(db, user, body.conversation_id)
    user_id = user.id

    def stream():
        with SessionLocal() as session:
            me = session.get(User, user_id)
            if body.conversation_id:
                convo = session.get(AiConversation, body.conversation_id)
            else:
                convo = AiConversation(user_id=me.id)
                session.add(convo)
                session.commit()
            yield from agent.run(session, me, convo, body.message.strip(), body.lang)

    headers = {"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"}
    return StreamingResponse(stream(), media_type="text/event-stream", headers=headers)


@router.post("/actions/{action_id}/confirm")
def confirm(action_id: int, body: ResolveIn, db: Session = Depends(get_db), user: User = Depends(chatter)):
    action = get_or_404(db, AssistantAction, action_id, "Action")
    if action.user_id != user.id:
        raise forbidden()
    summary = actions.execute(db, user, action, body.body)
    db.commit()
    return {"status": action.status, "summary": summary, "result": action.result}


@router.post("/actions/{action_id}/cancel")
def cancel(action_id: int, db: Session = Depends(get_db), user: User = Depends(chatter)):
    action = get_or_404(db, AssistantAction, action_id, "Action")
    if action.user_id != user.id:
        raise forbidden()
    if action.status == "pending":
        action.status = "cancelled"
        audit.record(db, user, "cancel", "assistant_action", action.id, via="vaastu_ai")
        db.commit()
    return {"status": action.status}


def _call(fn, *args):
    _guard()
    try:
        return fn(*args)
    except llm.AiUnavailable as error:
        raise bad_request(str(error)) from error


@router.post("/listing/parse")
def listing_parse(body: TextIn, db: Session = Depends(get_db), _: User = Depends(require("properties.edit"))):
    return _call(helpers.parse_listing, db, body.text)


@router.post("/listing/write")
def listing_write(body: FactsIn, db: Session = Depends(get_db), _: User = Depends(require("properties.edit"))):
    return _call(helpers.write_description, db, body.facts, body.tone)


@router.post("/search/properties")
def smart_search(body: TextIn, db: Session = Depends(get_db), _: User = Depends(require("properties.view"))):
    return _call(helpers.search_filters, db, body.text)


@router.post("/buyer/parse")
def buyer_parse(body: TextIn, db: Session = Depends(get_db), _: User = Depends(require("contacts.edit"))):
    return _call(helpers.parse_buyer, db, body.text)
