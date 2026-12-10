"""One shot AI helpers used across the app: listing drafts, descriptions, smart search, buyer capture."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.location import Locality
from app.models.property import PropertyCategory
from app.services.ai import llm, resolve
from app.services.ai.tools import listing_fields


def _opt(kind: str | list, enum: list | None = None) -> dict:
    types = kind if isinstance(kind, list) else [kind]
    spec: dict = {"type": [*types, "null"]}
    if enum:
        spec["enum"] = [*enum, None]
    return spec


def _schema(fields: dict) -> dict:
    return {"type": "object", "properties": fields, "required": list(fields), "additionalProperties": False}


def _vocab(db: Session) -> str:
    locs = db.scalars(select(Locality.name).where(Locality.is_active).order_by(Locality.name).limit(250)).all()
    cats = db.scalars(select(PropertyCategory.name).where(PropertyCategory.is_active)).all()
    return f"Known localities: {', '.join(locs) or 'none'}.\nProperty types: {', '.join(cats) or 'none'}."


MONEY_RULES = "Convert Indian money words to plain rupees: 45 lakh = 4500000, 1.2 crore = 12000000, 18k = 18000. Areas in square feet."

LISTING = _schema({
    "title": _opt("string"), "description": _opt("string"), "category": _opt("string"),
    "transaction": _opt("string", ["sale", "rent", "lease"]), "locality": _opt("string"), "society": _opt("string"),
    "bhk": _opt("integer"), "bathrooms": _opt("integer"), "carpet_area": _opt("number"), "builtup_area": _opt("number"),
    "plot_area": _opt("number"), "floor": _opt("integer"), "total_floors": _opt("integer"),
    "furnishing": _opt("string", ["unfurnished", "semi_furnished", "furnished"]), "parking": _opt("integer"), "lift": _opt("boolean"),
    "age_years": _opt("integer"), "construction": _opt("string", ["ready", "under_construction"]), "facing": _opt("string"),
    "asking_price": _opt("number"), "rent": _opt("number"), "deposit": _opt("number"), "maintenance": _opt("number"),
    "amenities": {"type": "array", "items": {"type": "string"}},
})


def parse_listing(db: Session, text: str) -> dict:
    system = f"""You turn a broker's rough notes (typed or spoken, in English, Hindi, Gujarati or a mix) into a property listing for an Indian real estate CRM.
All text output must be in English: translate society names, amenities, title and description to English (keep proper names in Latin script).
Fill only what the notes support; use null for anything not stated. Pick category and locality from the known lists when they fit.
Write an attractive English title (under 70 chars) and a 60 to 120 word English description that sells without exaggerating.
{MONEY_RULES}
Facing must be one of: East, West, North, South, North East, North West, South East, South West.
{_vocab(db)}"""
    raw = llm.json_reply(system, text, LISTING, "listing")
    draft, missing = listing_fields(db, {k: v for k, v in raw.items() if v is not None})
    return {"draft": draft, "missing": missing}


def write_description(db: Session, facts: dict, tone: str = "professional") -> dict:
    system = f"""Write a property listing for an Indian real estate CRM from the facts given.
Return a title under 70 characters and a {tone} 60 to 120 word description in English.
Always write in English, even if the facts are in another language. Use only the facts provided. Mention the locality, layout, key features and who it suits. No emojis, no exaggeration, no contact details."""
    return llm.json_reply(system, str({k: v for k, v in facts.items() if v not in (None, "", [], 0)}),
                          _schema({"title": {"type": "string"}, "description": {"type": "string"}}), "copy")


SEARCH = _schema({
    "q": _opt("string"), "zone": _opt("string"), "locality": _opt("string"), "category": _opt("string"),
    "transaction": _opt("string", ["sale", "rent"]), "bhk": _opt("integer"),
    "sort": _opt("string", ["newest", "price_asc", "price_desc", "area_desc"]),
    "price_min": _opt("number"), "price_max": _opt("number"), "explain": {"type": "string"},
})


def search_filters(db: Session, text: str) -> dict:
    zones = db.scalars(select(Locality.zone).distinct()).all()
    system = f"""Turn a property search request (any language) into filters for an Indian real estate CRM.
Use q only for a society, project or title word. Zones: {', '.join(z for z in zones if z)}.
{MONEY_RULES}
'explain' is a short English summary of the filters, like "3 BHK flats for sale in Alkapuri under ₹80 lakh".
{_vocab(db)}"""
    raw = llm.json_reply(system, text, SEARCH, "search")
    filters: dict = {"explain": raw.get("explain") or ""}
    for key in ("q", "zone", "transaction", "bhk", "sort", "price_min", "price_max"):
        if raw.get(key) not in (None, ""):
            filters[key] = raw[key]
    if raw.get("locality") and (loc := resolve.localities(db, [raw["locality"]])):
        filters["locality_id"] = loc[0].id
    if raw.get("category") and (cat := resolve.category(db, raw["category"])):
        filters["category_id"] = cat.id
    return filters


BUYER = _schema({
    "name": _opt("string"), "phone": _opt("string"), "email": _opt("string"), "priority": _opt("string", ["hot", "warm", "cold"]),
    "notes": _opt("string"), "transaction": _opt("string", ["sale", "rent", "lease"]), "category": _opt("string"),
    "localities": {"type": "array", "items": {"type": "string"}}, "budget_min": _opt("number"), "budget_max": _opt("number"),
    "bhk_min": _opt("integer"), "bhk_max": _opt("integer"), "area_min": _opt("number"),
    "furnishing": _opt("string", ["any", "unfurnished", "semi_furnished", "furnished"]), "parking_required": _opt("boolean"),
    "timeline": _opt("string", ["immediate", "1_month", "3_months", "6_months"]),
    "payment_mode": _opt("string", ["loan", "self"]), "requirement_notes": _opt("string"),
})


def parse_buyer(db: Session, text: str) -> dict:
    system = f"""Extract a buyer and what they want from a broker's notes (typed or spoken, any Indian language or mix) for a real estate CRM.
Use null when not stated. Phone: 10 digit Indian mobile without +91. Priority hot = ready to buy soon.
{MONEY_RULES}
Today is {now():%d %B %Y}.
{_vocab(db)}"""
    raw = llm.json_reply(system, text, BUYER, "buyer")
    locs = resolve.localities(db, raw.get("localities") or [])
    cat = resolve.category(db, raw.get("category"))
    phone = "".join(ch for ch in raw.get("phone") or "" if ch.isdigit())[-10:]
    contact = {k: raw[k] for k in ("name", "email", "priority", "notes") if raw.get(k)}
    if phone:
        contact["phone"] = phone
    requirement = {k: raw[k] for k in ("transaction", "budget_min", "budget_max", "bhk_min", "bhk_max", "area_min", "furnishing",
                                       "parking_required", "timeline", "payment_mode") if raw.get(k) not in (None, "")}
    if raw.get("requirement_notes"):
        requirement["notes"] = raw["requirement_notes"]
    if locs:
        requirement["locality_ids"] = [l.id for l in locs]
    if cat:
        requirement["category_id"] = cat.id
    return {"contact": contact, "requirement": requirement}
