import hashlib
import hmac
from collections import Counter
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import require
from app.core.errors import bad_request, forbidden
from app.core.lookup import get_or_404
from app.core.scope import apply_scope, can_touch
from app.models.contact import Contact
from app.models.property import Property
from app.models.user import User
from app.models.whatsapp import WaConversation, WaMessage, WaTemplate
from app.services import audit, settings_store, timeline
from app.services.whatsapp import client, compose, inbox
from app.api.routes.contacts import visible

router = APIRouter(prefix="/whatsapp", tags=["whatsapp"])
member = require("whatsapp.use")


class SendIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


class StartIn(BaseModel):
    contact_id: int
    body: str | None = None
    template_id: int | None = None
    property_id: int | None = None


class AssignIn(BaseModel):
    user_id: int


class TemplateIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    category: str = "utility"
    language: str = "en"
    body: str = Field(min_length=2)


def _convo_out(c: WaConversation) -> dict:
    return {
        "id": c.id, "phone": c.phone, "unread": c.unread, "last_message_at": c.last_message_at,
        "last_preview": c.last_preview,
        "contact": {"id": c.contact.id, "name": c.contact.name, "code": c.contact.code, "priority": c.contact.priority} if c.contact else None,
        "assigned_to": {"id": c.assigned_to.id, "name": c.assigned_to.name, "accent": c.assigned_to.accent} if c.assigned_to else None,
    }


def _msg_out(m: WaMessage) -> dict:
    return {"id": m.id, "direction": m.direction, "body": m.body, "status": m.status, "at": m.at}


def _convo(db: Session, user: User, convo_id: int) -> WaConversation:
    convo = get_or_404(db, WaConversation, convo_id, "Conversation")
    if convo.assigned_to_id and not can_touch(db, user, convo.assigned_to_id):
        raise forbidden()
    return convo


@router.get("/status")
def status(_: User = Depends(member)):
    return {"live": client.is_live(), "mode": "Meta Cloud API" if client.is_live() else "Sandbox"}


@router.get("/conversations")
def conversations(q: str | None = None, mine: bool = False, db: Session = Depends(get_db), user: User = Depends(member)):
    query = select(WaConversation).outerjoin(Contact, WaConversation.contact_id == Contact.id)
    if not user.can("contacts.view_all"):
        query = apply_scope(query, WaConversation.assigned_to_id, db, user)
    if mine:
        query = query.where(WaConversation.assigned_to_id == user.id)
    if q:
        like = f"%{q.lower()}%"
        query = query.where(or_(func.lower(Contact.name).like(like), WaConversation.phone.like(like)))
    rows = db.scalars(query.order_by(WaConversation.last_message_at.desc()).limit(200)).unique()
    return [_convo_out(c) for c in rows]


@router.get("/conversations/{convo_id}/messages")
def messages(convo_id: int, db: Session = Depends(get_db), user: User = Depends(member)):
    convo = _convo(db, user, convo_id)
    convo.unread = 0
    db.commit()
    rows = db.scalars(select(WaMessage).where(WaMessage.conversation_id == convo.id).order_by(WaMessage.at))
    return {"conversation": _convo_out(convo), "messages": [_msg_out(m) for m in rows]}


@router.post("/conversations/{convo_id}/messages")
def reply(convo_id: int, body: SendIn, db: Session = Depends(get_db), user: User = Depends(member)):
    convo = _convo(db, user, convo_id)
    convo.assigned_to_id = convo.assigned_to_id or user.id
    message = inbox.send(db, convo, body.body, user)
    db.commit()
    return _msg_out(message)


@router.post("/conversations/{convo_id}/assign")
def assign(convo_id: int, body: AssignIn, db: Session = Depends(get_db), user: User = Depends(require("whatsapp.use", "leads.assign"))):
    convo = get_or_404(db, WaConversation, convo_id, "Conversation")
    convo.assigned_to_id = get_or_404(db, User, body.user_id, "Employee").id
    audit.record(db, user, "assign", "wa_conversation", convo.id, to=body.user_id)
    db.commit()
    return _convo_out(convo)


@router.post("/send")
def start(body: StartIn, db: Session = Depends(get_db), user: User = Depends(member)):
    contact = visible(db, user, body.contact_id)
    company = settings_store.get(db, "company")["name"]
    text = body.body
    if body.property_id:
        prop = get_or_404(db, Property, body.property_id, "Property")
        text = (text + "\n\n" if text else "") + compose.property_message(prop, company)
        timeline.advance(db, user, contact.id, "shared")
    if body.template_id:
        template = get_or_404(db, WaTemplate, body.template_id, "Template")
        text = compose.render(template.body, {"name": contact.name.split()[0], "company": company, "agent": user.name})
    if not text:
        raise bad_request("Write a message or pick a template")
    convo = inbox.conversation_for(db, contact.whatsapp or contact.phone, contact)
    convo.assigned_to_id = convo.assigned_to_id or contact.assigned_to_id or user.id
    message = inbox.send(db, convo, text, user)
    db.commit()
    return {"conversation_id": convo.id, "message": _msg_out(message)}


def _template_out(t: WaTemplate) -> dict:
    return {"id": t.id, "name": t.name, "category": t.category, "language": t.language, "body": t.body, "status": t.status}


@router.get("/templates")
def templates(db: Session = Depends(get_db), _: User = Depends(member)):
    return [_template_out(t) for t in db.scalars(select(WaTemplate).order_by(WaTemplate.name))]


@router.post("/templates", status_code=201)
def create_template(body: TemplateIn, db: Session = Depends(get_db), user: User = Depends(require("settings.manage"))):
    template = WaTemplate(**body.model_dump(), status="pending" if client.is_live() else "approved")
    db.add(template)
    audit.record(db, user, "create", "wa_template", None, name=body.name)
    db.commit()
    return _template_out(template)


@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(member)):
    since = now() - timedelta(days=30)
    recent = db.scalars(select(WaMessage).where(WaMessage.at >= since)).all()
    by_status = Counter(m.status for m in recent if m.direction == "out")
    per_user = Counter(m.sent_by_id for m in recent if m.direction == "out" and m.sent_by_id)
    names = {u.id: u.name for u in db.scalars(select(User)).unique()}
    wa_leads = db.scalar(select(func.count()).where(Contact.source == "whatsapp")) or 0
    pending = db.scalar(select(func.count()).where(WaConversation.unread > 0)) or 0
    return {
        "sent": sum(by_status.values()),
        "delivered": by_status["delivered"] + by_status["read"],
        "read": by_status["read"],
        "failed": by_status["failed"],
        "replies": sum(1 for m in recent if m.direction == "in"),
        "pending_conversations": pending,
        "whatsapp_leads": wa_leads,
        "by_employee": [{"name": names.get(uid, "Unknown"), "sent": n} for uid, n in per_user.most_common()],
    }


@router.get("/webhook", response_class=PlainTextResponse)
def verify_webhook(
    mode: str = Query(alias="hub.mode"), token: str = Query(alias="hub.verify_token"),
    challenge: str = Query(alias="hub.challenge"),
):
    if mode == "subscribe" and hmac.compare_digest(token, settings.whatsapp_verify_token):
        return challenge
    raise HTTPException(403, "Verification failed")


@router.post("/webhook")
async def receive_webhook(request: Request, db: Session = Depends(get_db)):
    raw = await request.body()
    if settings.whatsapp_app_secret:
        expected = "sha256=" + hmac.new(settings.whatsapp_app_secret.encode(), raw, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, request.headers.get("x-hub-signature-256", "")):
            raise HTTPException(401, "Invalid signature")
    handled = inbox.process_webhook(db, await request.json())
    db.commit()
    return {"handled": handled}
