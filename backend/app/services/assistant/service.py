"""Assistant orchestrator.

Flow for every message:
  detect language, classify intent, extract entities, check permission,
  run one controlled tool, phrase the reply, log both sides.
"""

from sqlalchemy.orm import Session

from app.core.scope import visible_user_ids
from app.models.assistant import AssistantMessage
from app.models.user import User
from app.services import audit
from app.services.assistant import actions, entities, intents, language, replies, tools
from app.services.assistant.context import ToolContext, ToolResult
from app.services.assistant.phrases import SUGGESTIONS


def _log(db: Session, user: User, role: str, text: str, lang: str, intent: str = "", payload: dict | None = None) -> None:
    db.add(AssistantMessage(user_id=user.id, role=role, text=text, lang=lang, intent=intent, payload=payload or {}))


def payload(text: str, lang: str, intent: str, result: ToolResult | None) -> dict:
    result = result or ToolResult(facts={})
    return {
        "reply": text,
        "lang": lang,
        "intent": intent,
        "records": result.records,
        "source": result.source,
        "chart": result.chart,
        "action": result.action,
        "draft": result.facts.get("draft") if result.action else None,
        "suggestions": SUGGESTIONS[lang][:3],
    }


def handle(db: Session, user: User, message: str, lang_hint: str | None = None) -> dict:
    text = language.normalize_digits(message.strip())
    lang = language.detect(text, lang_hint)
    _log(db, user, "user", message, lang)

    intent = intents.classify(text) or "unclear"
    ctx = ToolContext(db=db, user=user, allowed=visible_user_ids(db, user))
    found = entities.extract(db, text, ctx.allowed)
    result: ToolResult | None = None

    if intent == "unclear":
        reply = replies.say("unclear", lang)
    elif intent == "help":
        reply = replies.say("help", lang)
    elif intent == "create_reminder":
        reply, result = actions.propose_reminder(ctx, found, lang)
    elif intent == "draft_whatsapp":
        reply, result = actions.propose_whatsapp(ctx, found, lang)
    else:
        tool, permission = tools.READ_TOOLS[intent]
        if permission and not user.can(permission):
            reply = replies.say("denied", lang)
        else:
            result = tool(ctx, found)
            reply = replies.say(f"missing.{result.missing}", lang) if result.missing else replies.compose(intent, lang, result.facts)

    response = payload(reply, lang, intent, result)
    _log(db, user, "assistant", reply, lang, intent, {k: response[k] for k in ("records", "source", "chart", "action", "draft")})
    audit.record(db, user, "ask", "assistant", None, via="assistant", intent=intent)
    db.commit()
    return response
