"""Pulls structured facts out of a spoken or typed sentence."""

import re
from dataclasses import dataclass, field
from datetime import datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.contact import Contact
from app.models.location import Locality
from app.services.assistant import lexicon

_MONEY = re.compile(
    r"(\d+(?:\.\d+)?)\s*(crore|cr|करोड़|करोड|કરોડ|lakh|lakhs|lac|l\b|लाख|લાખ|k\b|thousand|हजार|હજાર)",
    re.IGNORECASE,
)
_BHK = re.compile(r"(\d)\s*(?:bhk|b\.h\.k|बीएचके|બીએચકે)", re.IGNORECASE)
_CODE = re.compile(r"\b(?:pr|PR)[-\s]?(\d{1,5})\b")
_TIME = re.compile(r"(\d{1,2})(?::(\d{2}))?\s*(am|pm|बजे|વાગ્યે|વાગે)", re.IGNORECASE)
_UNITS = {"crore": 1e7, "cr": 1e7, "करोड़": 1e7, "करोड": 1e7, "કરોડ": 1e7,
          "k": 1e3, "thousand": 1e3, "हजार": 1e3, "હજાર": 1e3}


@dataclass
class Entities:
    localities: list[Locality] = field(default_factory=list)
    bhk: int | None = None
    budget_min: float | None = None
    budget_max: float | None = None
    period: str | None = None
    property_code: str | None = None
    newest_property: bool = False
    transaction: str | None = None
    contact: Contact | None = None
    when: datetime | None = None

    @staticmethod
    def _inr(value: float) -> str:
        return f"₹{value / 1e7:.2f} Cr" if value >= 1e7 else f"₹{value / 1e5:.1f} lakh"

    def describe(self) -> list[str]:
        parts = []
        if self.localities:
            parts.append("locality " + ", ".join(l.name for l in self.localities))
        if self.bhk:
            parts.append(f"{self.bhk} BHK")
        if self.budget_max:
            parts.append(f"price up to {self._inr(self.budget_max)}")
        if self.budget_min:
            parts.append(f"price from {self._inr(self.budget_min)}")
        if self.transaction:
            parts.append(self.transaction)
        if self.period:
            parts.append(self.period.replace("_", " "))
        return parts


def _has(text: str, words: list[str]) -> bool:
    return lexicon.any_of(text, words)


def _money(text: str, entities: Entities) -> None:
    for match in _MONEY.finditer(text):
        amount = float(match.group(1)) * _UNITS.get(match.group(2).lower(), 1e5)
        window = text[max(0, match.start() - 18): match.end() + 18]
        if _has(window, lexicon.ABOVE):
            entities.budget_min = amount
        else:
            entities.budget_max = amount


def _localities(db: Session, text: str) -> list[Locality]:
    found: list[tuple[int, Locality]] = []
    for loc in db.scalars(select(Locality).where(Locality.is_active)).unique():
        names = [loc.name.lower(), *[a.lower() for a in (loc.aliases or [])]]
        hits = [len(n) for n in names if n and lexicon.contains(text, n)]
        if hits:
            found.append((max(hits), loc))
    found.sort(key=lambda pair: -pair[0])
    chosen: list[Locality] = []
    for _, loc in found:
        if not any(loc.name.lower() in c.name.lower() for c in chosen):
            chosen.append(loc)
    return chosen[:3]


def _contact(db: Session, text: str, allowed: list[int] | None) -> Contact | None:
    query = select(Contact)
    if allowed is not None:
        query = query.where(Contact.assigned_to_id.in_(allowed))
    best, best_len = None, 0
    for contact in db.scalars(query).unique():
        full = contact.name.lower()
        first = full.split()[0]
        if full in text and len(full) > best_len:
            best, best_len = contact, len(full)
        elif len(first) >= 4 and re.search(rf"\b{re.escape(first)}\b", text) and len(first) > best_len:
            best, best_len = contact, len(first)
    return best


def _when(text: str, period: str | None) -> datetime | None:
    base = now()
    day = base.date() + timedelta(days=1) if period == "tomorrow" else base.date()
    match = _TIME.search(text)
    if not match:
        return datetime.combine(day, time(11, 0)) if period in ("today", "tomorrow") else None
    hour, minute, suffix = int(match.group(1)), int(match.group(2) or 0), match.group(3).lower()
    if suffix == "pm" and hour < 12:
        hour += 12
    if suffix in ("बजे", "વાગ્યે", "વાગે") and hour < 8:
        hour += 12
    return datetime.combine(day, time(min(hour, 23), minute))


def extract(db: Session, raw: str, allowed: list[int] | None) -> Entities:
    text = raw.lower()
    entities = Entities()
    entities.localities = _localities(db, text)
    if match := _BHK.search(text):
        entities.bhk = int(match.group(1))
    _money(text, entities)
    entities.period = next((p for p, words in lexicon.PERIODS.items() if _has(text, words)), None)
    if match := _CODE.search(raw):
        entities.property_code = f"PR-{int(match.group(1)):04d}"
    entities.newest_property = _has(text, lexicon.NEWEST)
    entities.transaction = "rent" if _has(text, lexicon.RENT) else None
    entities.contact = _contact(db, text, allowed)
    entities.when = _when(text, entities.period)
    return entities
