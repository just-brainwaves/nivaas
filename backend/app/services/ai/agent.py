"""The Vaastu AI agent loop.

user message -> model -> (tool calls -> results -> model)* -> answer
Every step streams to the browser as small JSON events, and every turn is
saved so a conversation can be reopened later with its visuals intact.
"""

import json
from collections.abc import Iterator

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.config import settings
from app.core.scope import visible_user_ids
from app.models.assistant import AiConversation, AiMessage
from app.models.location import Locality
from app.models.property import PropertyCategory
from app.models.user import User
from app.services import audit, settings_store
from app.services.ai import llm, tools
from app.services.assistant.context import ToolContext

HISTORY_TURNS = 40
TOOL_RESULT_CAP = 7000
LANG_NAMES = {"en": "English", "hi": "Hindi", "gu": "Gujarati"}


def system_prompt(db: Session, user: User, lang: str | None) -> str:
    company = settings_store.get(db, "company").get("name") or "the company"
    locs = db.scalars(select(Locality.name).where(Locality.is_active).order_by(Locality.name).limit(200)).all()
    cats = db.scalars(select(PropertyCategory.name).where(PropertyCategory.is_active)).all()
    moment = now()
    language = (f"The user picked {LANG_NAMES[lang]}. Always answer in {LANG_NAMES[lang]}." if lang in LANG_NAMES else
                "Answer in the language and script the user writes in: English, Hindi, Gujarati, Hinglish or Gujlish. Match them exactly.")
    return f"""You are Vaastu AI, the business copilot inside {company}'s real estate CRM in India.
You talk to {user.name} ({user.role.name}). Now: {moment:%A %d %B %Y, %I:%M %p} IST.

{language}

How you work:
- Use tools for every fact about the business. Never invent properties, people, prices or numbers.
- Call several tools in parallel when a question needs more than one view.
- Tools that say "Shows ..." already render visuals for the user. Do not repeat their content as a list in text; add insight instead.
- When numbers would read better as a picture, call show_chart, show_stats or show_table. Prefer one strong visual over many weak ones.
- Keep text short and useful: 1 to 4 sentences, or a few tight bullets. Use **bold** for the key number. Light markdown only.
- Money is in rupees. Write it the Indian way: ₹45 lakh, ₹1.2 crore, ₹18,000/month.
- Changes (reminders, WhatsApp, new buyers) are only proposed; the user presses Confirm. Never claim something was saved or sent.
- Listings are always in English: whatever language the user speaks, write every draft_listing field (title, description, society, amenities) in English, translating as needed. Your chat reply still follows the user's language.
- Never guess facts the user did not give. Ask instead of inventing, so listings are never vague.
- Listing flow:
  1. When the user wants to list a property, check what is missing. Essentials: property type, sale or rent, locality, price (or rent), area. For flats and houses also BHK, floor and total floors, furnishing. Nice to have: bathrooms, parking, facing, age, society, amenities, lift.
  2. If essentials or several nice-to-haves are missing, call ask_user with only the missing ones (max 6), as short questions with options: e.g. BHK [1,2,3,4,5+], furnishing [Unfurnished, Semi furnished, Furnished], facing [East, West, North, South, ...], localities from the known list, number questions with a unit. Write one short intro line. Keep allow_skip true so the user can choose "Create listing now". Then stop.
  3. If the user answers, use the answers. If they say create now, call draft_listing with what you have.
  4. When everything essential is known, call draft_listing directly.
  5. After a draft exists, any new details the user gives update it: call draft_listing again with ALL fields merged (old plus new), and say what changed.
- Use ask_user too when a request is ambiguous (which buyer, which property, what budget) instead of a long text question.
- If a tool returns an error, explain simply and suggest the next step.
- End with one short follow up suggestion only when it is genuinely useful.

Known localities: {", ".join(locs) or "none set up yet"}.
Property types: {", ".join(cats) or "none set up yet"}.
If the business has no data yet, say so kindly and suggest adding the first listing or buyer."""


def _history(db: Session, convo: AiConversation) -> list[dict]:
    rows = list(db.scalars(select(AiMessage).where(AiMessage.conversation_id == convo.id).order_by(AiMessage.id.desc()).limit(HISTORY_TURNS)))
    rows.reverse()
    while rows and rows[0].role != "user":  # never start on a tool reply that lost its call
        rows.pop(0)
    out: list[dict] = []
    for m in rows:
        if m.role == "user":
            out.append({"role": "user", "content": m.content})
        elif m.role == "assistant":
            item: dict = {"role": "assistant", "content": m.content or None}
            if m.tool_calls:
                item["tool_calls"] = m.tool_calls
            out.append(item)
        else:
            out.append({"role": "tool", "tool_call_id": m.tool_call_id, "content": m.content})
    return out


def _event(kind: str, **data) -> str:
    return "data: " + json.dumps({"type": kind, **data}, default=str, ensure_ascii=False) + "\n\n"


def _title(text: str) -> str:
    clean = " ".join(text.split())
    return clean[:60] + ("…" if len(clean) > 60 else "")


def run(db: Session, user: User, convo: AiConversation, message: str, lang: str | None) -> Iterator[str]:
    db.add(AiMessage(conversation_id=convo.id, role="user", content=message))
    if convo.title == "New chat":
        convo.title = _title(message)
    convo.updated_at = now()
    db.commit()
    yield _event("conversation", id=convo.id, title=convo.title)

    ctx = ToolContext(db=db, user=user, allowed=visible_user_ids(db, user))
    messages = [{"role": "system", "content": system_prompt(db, user, lang)}, *_history(db, convo)]
    used: list[str] = []

    try:
        for _step in range(settings.ai_max_steps):
            text, calls = "", []
            for part in llm.stream_chat(messages, tools.SPECS):
                if "text" in part:
                    text += part["text"]
                    yield _event("text", delta=part["text"])
                else:
                    calls = [c for c in part["tool_calls"] if c["name"]]
            if not calls:
                db.add(AiMessage(conversation_id=convo.id, role="assistant", content=text))
                break

            wire_calls = [{"id": c["id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"] or "{}"}} for c in calls]
            db.add(AiMessage(conversation_id=convo.id, role="assistant", content=text, tool_calls=wire_calls))
            messages.append({"role": "assistant", "content": text or None, "tool_calls": wire_calls})
            if text:
                yield _event("break")

            for call in calls:
                yield _event("tool", id=call["id"], name=call["name"], label=tools.LABELS.get(call["name"], "Working"), status="running")
                result = tools.run(ctx, call["name"], call["arguments"])
                content = json.dumps(result.data, default=str, ensure_ascii=False)[:TOOL_RESULT_CAP]
                db.add(AiMessage(conversation_id=convo.id, role="tool", tool_call_id=call["id"], content=content, blocks=result.blocks))
                messages.append({"role": "tool", "tool_call_id": call["id"], "content": content})
                failed = isinstance(result.data, dict) and "error" in result.data
                yield _event("tool", id=call["id"], name=call["name"], status="error" if failed else "done")
                for block in result.blocks:
                    yield _event("block", block=block)
                used.append(call["name"])
            db.commit()
            if any(c["name"] == "ask_user" for c in calls):
                break  # the question card is on screen; the user's answer starts the next turn
        else:
            yield _event("text", delta="\n\nI stopped here to keep things quick. Ask me to continue if you need more.")
    except llm.AiUnavailable as error:
        db.rollback()
        yield _event("error", message=str(error))
    convo.updated_at = now()
    audit.record(db, user, "ask", "assistant", convo.id, via="vaastu_ai", tools=used[:12])
    db.commit()
    yield _event("done")


def transcript(db: Session, convo: AiConversation) -> list[dict]:
    """The conversation as the user saw it: their messages, the answers, and every visual."""
    rows = db.scalars(select(AiMessage).where(AiMessage.conversation_id == convo.id).order_by(AiMessage.id)).all()
    turns: list[dict] = []
    current: dict | None = None
    for m in rows:
        if m.role == "user":
            current = None
            turns.append({"id": m.id, "role": "user", "text": m.content, "at": m.at})
            continue
        if current is None:
            current = {"id": m.id, "role": "assistant", "parts": [], "tools": [], "at": m.at}
            turns.append(current)
        if m.role == "assistant":
            if m.content:
                current["parts"].append({"kind": "text", "text": m.content})
            for call in m.tool_calls or []:
                current["tools"].append({"id": call["id"], "name": call["function"]["name"],
                                         "label": tools.LABELS.get(call["function"]["name"], "Working"), "status": "done"})
        else:
            for block in m.blocks or []:
                current["parts"].append({"kind": "block", "block": block})
    return turns
