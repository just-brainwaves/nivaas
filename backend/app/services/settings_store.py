"""Owner editable business settings with safe defaults."""

from copy import deepcopy

from sqlalchemy.orm import Session

from app.models.system import Setting

DEFAULTS: dict[str, dict] = {
    "matching": {
        "weights": {"locality": 30, "budget": 25, "config": 15, "area": 10, "parking": 10, "other": 10},
        "budget_flex_pct": 10,
        "nearby_credit": 60,
        "tiers": {"excellent": 80, "good": 60, "partial": 40},
    },
    "company": {
        "name": "Vaastu Real Estate",
        "city": "Vadodara",
        "phone": "",
        "default_brokerage_pct": 1.0,
    },
    "whatsapp": {"auto_create_leads": True, "auto_reply": True},
    "assistant": {"voice_retention_days": 0, "speak_replies": True},
}


def get(db: Session, key: str) -> dict:
    row = db.get(Setting, key)
    merged = deepcopy(DEFAULTS.get(key, {}))
    if row:
        merged.update(row.value or {})
    return merged


def put(db: Session, key: str, value: dict) -> dict:
    row = db.get(Setting, key)
    if row:
        row.value = {**(row.value or {}), **value}
    else:
        db.add(Setting(key=key, value=value))
    db.flush()
    return get(db, key)
