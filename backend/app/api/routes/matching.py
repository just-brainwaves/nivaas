from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.lookup import get_or_404
from app.core.scope import visible_user_ids
from app.models.contact import Contact, Requirement
from app.models.matching import PropertyMatch
from app.models.property import Property
from app.models.user import User
from app.schemas.common import ContactBrief
from app.schemas.contacts import RequirementIn, RequirementOut
from app.schemas.operations import MatchOut, MatchStateIn, PropertyBrief
from app.services import audit, timeline
from app.services.matching import engine
from app.api.routes.contacts import visible

router = APIRouter(tags=["matching"])


def _match_out(req: Requirement, prop: Property, score: float, tier: str, state: str, breakdown: list) -> MatchOut:
    return MatchOut(
        requirement_id=req.id,
        requirement_label=req.label or f"{req.transaction.title()} requirement",
        buyer=ContactBrief.model_validate(req.contact),
        property=PropertyBrief.model_validate(prop),
        locality=prop.locality.name,
        score=score, tier=tier, state=state, breakdown=breakdown,
    )


def _from_scored(items: list[engine.Scored]) -> list[MatchOut]:
    return [
        _match_out(i.requirement, i.property, i.result.score, i.result.tier, i.state, i.result.breakdown)
        for i in items
    ]


@router.get("/contacts/{contact_id}/requirements", response_model=list[RequirementOut])
def list_requirements(contact_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    visible(db, user, contact_id)
    return db.scalars(select(Requirement).where(Requirement.contact_id == contact_id).order_by(Requirement.id)).unique().all()


@router.post("/contacts/{contact_id}/requirements", response_model=RequirementOut, status_code=201)
def add_requirement(contact_id: int, body: RequirementIn, db: Session = Depends(get_db), user: User = Depends(require("contacts.edit"))):
    contact = visible(db, user, contact_id)
    contact.is_buyer = True
    req = Requirement(**body.model_dump(), contact_id=contact.id)
    db.add(req)
    db.flush()
    timeline.log(db, user, "requirement", f"Requirement added: {req.label or req.transaction}", contact.id)
    timeline.advance(db, user, contact.id, "qualified")
    audit.record(db, user, "create", "requirement", req.id)
    db.commit()
    return req


@router.put("/requirements/{requirement_id}", response_model=RequirementOut)
def update_requirement(requirement_id: int, body: RequirementIn, db: Session = Depends(get_db), user: User = Depends(require("contacts.edit"))):
    req = get_or_404(db, Requirement, requirement_id, "Requirement")
    visible(db, user, req.contact_id)
    for key, value in body.model_dump().items():
        setattr(req, key, value)
    audit.record(db, user, "update", "requirement", req.id)
    db.commit()
    return req


@router.get("/matching/buyers/{contact_id}", response_model=list[MatchOut])
def matches_for_buyer(contact_id: int, include_dismissed: bool = False, db: Session = Depends(get_db), user: User = Depends(current_user)):
    contact = visible(db, user, contact_id)
    results: list[MatchOut] = []
    for req in [r for r in contact.requirements if r.is_active]:
        results += _from_scored(engine.for_requirement(db, req, include_dismissed))
    db.commit()
    return sorted(results, key=lambda m: m.score, reverse=True)


@router.get("/matching/properties/{property_id}", response_model=list[MatchOut])
def matches_for_property(property_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    prop = get_or_404(db, Property, property_id, "Property")
    scored = engine.for_property(db, prop)
    db.commit()
    allowed = visible_user_ids(db, user)
    if allowed is not None:
        scored = [s for s in scored if s.requirement.contact.assigned_to_id in allowed]
    return _from_scored(scored)


@router.get("/matching/feed", response_model=list[MatchOut])
def match_feed(tier: str | None = None, state: str | None = None, limit: int = 60, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Strongest remembered matches across the visible book of buyers."""
    query = (
        select(PropertyMatch).join(Requirement).join(Contact).join(Property, PropertyMatch.property_id == Property.id)
        .where(Property.status.in_(["available", "on_hold", "negotiation"]), Requirement.is_active)
        .order_by(PropertyMatch.score.desc())
    )
    query = query.where(PropertyMatch.state == state) if state else query.where(PropertyMatch.state != "dismissed")
    if tier:
        query = query.where(PropertyMatch.tier == tier)
    allowed = visible_user_ids(db, user)
    if allowed is not None:
        query = query.where(Contact.assigned_to_id.in_(allowed))
    rows = db.scalars(query.limit(limit)).unique().all()
    return [_match_out(r.requirement, r.property, r.score, r.tier, r.state, r.breakdown) for r in rows]


@router.post("/matching/state")
def set_match_state(body: MatchStateIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    req = get_or_404(db, Requirement, body.requirement_id, "Requirement")
    visible(db, user, req.contact_id)
    row = engine.set_state(db, body.requirement_id, body.property_id, body.state)
    if row and body.state in ("shortlisted", "shared"):
        verb = "Shortlisted" if body.state == "shortlisted" else "Shared"
        timeline.log(db, user, "share", f"{verb} {row.property.title}", req.contact_id, property_id=row.property_id)
        if body.state == "shared":
            timeline.advance(db, user, req.contact_id, "shared")
    db.commit()
    return {"ok": bool(row), "state": body.state}


@router.post("/matching/refresh")
def refresh_all(db: Session = Depends(get_db), user: User = Depends(require("settings.manage"))):
    total = 0
    for req in db.scalars(select(Requirement).where(Requirement.is_active)).unique():
        total += len(engine.for_requirement(db, req))
    audit.record(db, user, "refresh", "matching", None, matches=total)
    db.commit()
    return {"matches": total}
