"""Shared company inbox: outbound sends and inbound webhook processing."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.contact import Contact
from app.models.system import AuditLog
from app.models.user import User
from app.models.whatsapp import WaConversation, WaMessage
from app.services import codes, contacts, notify, settings_store, timeline
from app.services.whatsapp import client

STATUS_RANK = {"failed": 0, "queued": 1, "sent": 2, "delivered": 3, "read": 4}


def conversation_for(db: Session, phone: str, contact: Contact | None = None) -> WaConversation:
    phone = contacts.normalize_phone(phone)
    convo = db.scalar(select(WaConversation).where(WaConversation.phone == phone))
    if not convo:
        contact = contact or contacts.find_existing(db, phone)
        convo = WaConversation(
            phone=phone,
            contact_id=contact.id if contact else None,
            assigned_to_id=contact.assigned_to_id if contact else None,
        )
        db.add(convo)
        db.flush()
    return convo


def send(db: Session, convo: WaConversation, body: str, user: User | None) -> WaMessage:
    result = client.send_text(convo.phone, body)
    message = WaMessage(
        conversation_id=convo.id, direction="out", body=body, status=result.status,
        wa_id=result.wa_id, sent_by_id=user.id if user else None,
    )
    db.add(message)
    convo.last_message_at, convo.last_preview = now(), body[:160]
    if convo.contact_id:
        timeline.log(db, user, "whatsapp", f"WhatsApp sent: {body[:90]}", convo.contact_id)
    db.flush()
    return message


def _incoming_contact(db: Session, phone: str, name: str) -> Contact | None:
    if not settings_store.get(db, "whatsapp")["auto_create_leads"]:
        return None
    contact = Contact(
        code=codes.next_code(db, Contact, "contact"), name=name or f"WhatsApp {phone[-4:]}",
        phone=phone, whatsapp=phone, whatsapp_opt_in=True, source="whatsapp", is_buyer=True, priority="warm",
    )
    db.add(contact)
    db.flush()
    contacts.create_lead_for(db, contact, None)
    notify.push_owners(db, "New WhatsApp enquiry", f"{contact.name} wrote in for the first time", f"/buyers/{contact.id}", "lead")
    return contact


def receive(db: Session, phone: str, body: str, wa_id: str, name: str = "") -> WaMessage:
    phone = contacts.normalize_phone(phone)
    existing = contacts.find_existing(db, phone)
    convo = conversation_for(db, phone, existing)
    if not convo.contact_id:
        contact = _incoming_contact(db, phone, name)
        if contact:
            convo.contact_id = contact.id
    message = WaMessage(conversation_id=convo.id, direction="in", body=body, status="received", wa_id=wa_id)
    db.add(message)
    convo.last_message_at, convo.last_preview = now(), body[:160]
    convo.unread += 1
    if convo.contact_id:
        timeline.log(db, None, "whatsapp", f"Customer wrote: {body[:90]}", convo.contact_id)
    notify.push(db, convo.assigned_to_id, "New WhatsApp message", body[:120], "/whatsapp", "message")
    db.flush()
    return message


def update_status(db: Session, wa_id: str, status: str) -> None:
    message = db.scalar(select(WaMessage).where(WaMessage.wa_id == wa_id))
    if message and STATUS_RANK.get(status, 0) >= STATUS_RANK.get(message.status, 0):
        message.status = status


def process_webhook(db: Session, payload: dict) -> int:
    handled = 0
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            names = {c.get("wa_id"): c.get("profile", {}).get("name", "") for c in value.get("contacts", [])}
            for msg in value.get("messages", []):
                text = msg.get("text", {}).get("body") or f"[{msg.get('type', 'message')}]"
                receive(db, msg["from"], text, msg.get("id", ""), names.get(msg["from"], ""))
                handled += 1
            for status in value.get("statuses", []):
                update_status(db, status.get("id", ""), status.get("status", ""))
                handled += 1
    db.add(AuditLog(action="webhook", entity="whatsapp", detail={"events": str(handled)}, via="webhook"))
    return handled
