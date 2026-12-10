"""Turns the names the model uses (localities, types, people, codes) into real records."""

from difflib import get_close_matches

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.contact import Contact
from app.models.location import Locality
from app.models.property import Property, PropertyCategory


def _norm(text: str) -> str:
    return " ".join(text.lower().replace("-", " ").split())


def localities(db: Session, names: list[str] | None) -> list[Locality]:
    if not names:
        return []
    rows = list(db.scalars(select(Locality).where(Locality.is_active)).unique())
    index: dict[str, Locality] = {}
    for loc in rows:
        index[_norm(loc.name)] = loc
        for alias in loc.aliases or []:
            index[_norm(alias)] = loc
    found: list[Locality] = []
    for name in names:
        key = _norm(name)
        hit = index.get(key) or next((loc for k, loc in index.items() if key and (key in k or k in key)), None)
        if not hit and (close := get_close_matches(key, list(index), n=1, cutoff=0.75)):
            hit = index[close[0]]
        if hit and hit not in found:
            found.append(hit)
    return found


def zone_localities(db: Session, zone: str | None) -> list[Locality]:
    if not zone:
        return []
    return list(db.scalars(select(Locality).where(Locality.is_active, Locality.zone.ilike(zone))).unique())


def category(db: Session, name: str | None) -> PropertyCategory | None:
    if not name:
        return None
    rows = list(db.scalars(select(PropertyCategory).where(PropertyCategory.is_active)))
    key = _norm(name)
    for cat in rows:
        if _norm(cat.name) == key:
            return cat
    for cat in rows:
        cname = _norm(cat.name)
        if key in cname or cname in key or key.rstrip("s") in cname:
            return cat
    close = get_close_matches(key, [_norm(c.name) for c in rows], n=1, cutoff=0.6)
    return next((c for c in rows if close and _norm(c.name) == close[0]), None)


def contact(db: Session, ref: str | None, allowed: list[int] | None) -> Contact | None:
    """Finds a person by code, phone or name, within the people this user may see."""
    if not ref:
        return None
    ref = ref.strip()
    query = select(Contact)
    if allowed is not None:
        query = query.where(Contact.assigned_to_id.in_(allowed))
    digits = "".join(ch for ch in ref if ch.isdigit())
    exact = db.scalars(query.where(or_(Contact.code.ilike(ref), *( [Contact.phone.like(f"%{digits[-10:]}")] if len(digits) >= 6 else [] )))).first()
    if exact:
        return exact
    named = list(db.scalars(query.where(Contact.name.ilike(f"%{ref}%")).order_by(Contact.updated_at.desc()).limit(5)).unique())
    if named:
        return named[0]
    first = ref.split()[0]
    return db.scalars(query.where(Contact.name.ilike(f"{first}%")).order_by(Contact.updated_at.desc())).first()


def property_(db: Session, ref: str | None) -> Property | None:
    if not ref:
        return None
    ref = ref.strip()
    hit = db.scalars(select(Property).where(Property.code.ilike(ref))).first()
    if hit:
        return hit
    digits = "".join(ch for ch in ref if ch.isdigit())
    if digits:
        hit = db.scalars(select(Property).where(Property.code.ilike(f"%{digits}"))).first()
        if hit:
            return hit
    return db.scalars(select(Property).where(or_(Property.title.ilike(f"%{ref}%"), Property.society.ilike(f"%{ref}%")))
                      .order_by(Property.created_at.desc())).first()
