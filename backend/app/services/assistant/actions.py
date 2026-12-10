"""Consequential actions. The assistant proposes, the owner confirms, then it runs."""

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.errors import bad_request
from app.models.assistant import AssistantAction
from app.models.contact import Contact
from app.models.pipeline import FollowUp
from app.models.property import Property
from app.models.user import User
from app.services import audit, settings_store, timeline
from app.services.assistant import replies
from app.services.assistant.context import ToolContext, ToolResult
from app.services.assistant.entities import Entities
from app.services.whatsapp import compose, inbox

CHANNEL_WORDS = {"en": "call", "hi": "कॉल", "gu": "કૉલ"}


def _stamp(moment: datetime) -> str:
    return moment.strftime("%d %b, %I:%M %p")


def _store(ctx: ToolContext, intent: str, summary: str, params: dict) -> dict:
    action = AssistantAction(user_id=ctx.user.id, intent=intent, summary=summary, params=params)
    ctx.db.add(action)
    ctx.db.flush()
    return {"id": action.id, "intent": intent, "summary": summary, "params": params}


def propose_reminder(ctx: ToolContext, e: Entities, lang: str) -> tuple[str, ToolResult]:
    if not e.contact:
        return replies.say("missing.contact", lang), ToolResult(facts={}, missing="contact")
    when = e.when or (now() + timedelta(days=1)).replace(hour=11, minute=0, second=0)
    summary = f"Call follow up with {e.contact.name} on {_stamp(when)}"
    action = _store(ctx, "create_reminder", summary, {"contact_id": e.contact.id, "due_at": when.isoformat()})
    text = replies.say("action.reminder", lang, name=e.contact.name, when=_stamp(when), channel=CHANNEL_WORDS[lang])
    return text, ToolResult(facts={}, action=action, source="Nothing is saved until you confirm")


def propose_whatsapp(ctx: ToolContext, e: Entities, lang: str) -> tuple[str, ToolResult]:
    if not e.contact:
        return replies.say("missing.contact", lang), ToolResult(facts={}, missing="contact")
    company = settings_store.get(ctx.db, "company")["name"]
    first = e.contact.name.split()[0]
    prop = None
    if e.property_code:
        prop = ctx.db.query(Property).filter(Property.code == e.property_code).first()
    elif e.newest_property:
        prop = ctx.db.query(Property).order_by(Property.created_at.desc()).first()
    draft = f"Namaste {first}, this is {ctx.user.name.split()[0]} from {company}."
    if prop:
        draft += " I have a property that fits what you are looking for:\n\n" + compose.property_message(prop, company)
        draft += "\n\nWould you like to plan a site visit this week?"
    else:
        draft += " Just checking in on your property search. Is there a good time to talk today?"
    summary = f"Send WhatsApp to {e.contact.name}"
    action = _store(ctx, "draft_whatsapp", summary, {"contact_id": e.contact.id, "body": draft})
    text = replies.say("action.whatsapp", lang, name=e.contact.name)
    return text, ToolResult(facts={"draft": draft}, action=action, source="Message goes out only after you confirm")


def execute(db: Session, user: User, action: AssistantAction, edited_body: str | None = None) -> str:
    if action.status != "pending":
        raise bad_request("This action was already handled")
    if action.intent == "create_buyer":
        from app.services import contacts as contacts_svc
        created = contacts_svc.create_from_ai(db, user, action.params)
        action.result = {"contact_id": created.id, "link": f"/buyers/{created.id}"}
        action.status = "executed"
        audit.record(db, user, "execute", "assistant_action", action.id, via="assistant", intent=action.intent, summary=action.summary)
        return action.summary
    contact = db.get(Contact, action.params["contact_id"])
    if not contact:
        raise bad_request("The customer for this action no longer exists")

    if action.intent == "create_reminder":
        due = datetime.fromisoformat(action.params["due_at"])
        lead = timeline.open_lead(db, contact.id)
        item = FollowUp(contact_id=contact.id, lead_id=lead.id if lead else None, user_id=contact.assigned_to_id or user.id,
                        due_at=due, channel=action.params.get("channel", "call"), note=action.params.get("note") or "Created by Vaastu AI")
        db.add(item)
        db.flush()
        action.result = {"followup_id": item.id}
    elif action.intent == "draft_whatsapp":
        body = edited_body or action.params["body"]
        convo = inbox.conversation_for(db, contact.whatsapp or contact.phone, contact)
        message = inbox.send(db, convo, body, user)
        action.result = {"conversation_id": convo.id, "status": message.status}
    else:
        raise bad_request("Unknown action")

    action.status = "executed"
    audit.record(db, user, "execute", "assistant_action", action.id, via="assistant", intent=action.intent, summary=action.summary)
    return action.summary
