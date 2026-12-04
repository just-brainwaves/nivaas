from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.database import get_db
from app.core.deps import current_user
from app.core.errors import bad_request, forbidden
from app.core.validators import ensure_future
from app.core.lookup import get_or_404, reject_nulls
from app.core.scope import apply_scope, can_touch, check_assignee
from app.models.pipeline import FollowUp
from app.models.property import Property
from app.models.user import User
from app.models.visit import VISIT_STATUSES, SiteVisit
from app.schemas.operations import CheckInIn, VisitIn, VisitOut, VisitPatch
from app.services import audit, notify, timeline
from app.api.routes.contacts import visible

router = APIRouter(prefix="/visits", tags=["visits"])


def _visit(db: Session, user: User, visit_id: int) -> SiteVisit:
    visit = get_or_404(db, SiteVisit, visit_id, "Site visit")
    if not can_touch(db, user, visit.user_id):
        raise forbidden()
    return visit


@router.get("", response_model=list[VisitOut])
def list_visits(
    start: date | None = None, end: date | None = None, status: str | None = None,
    user_id: int | None = None, property_id: int | None = None, contact_id: int | None = None,
    db: Session = Depends(get_db), user: User = Depends(current_user),
):
    query = apply_scope(select(SiteVisit), SiteVisit.user_id, db, user)
    if start:
        query = query.where(SiteVisit.scheduled_at >= datetime.combine(start, datetime.min.time()))
    if end:
        query = query.where(SiteVisit.scheduled_at < datetime.combine(end + timedelta(days=1), datetime.min.time()))
    if status:
        query = query.where(SiteVisit.status.in_(status.split(",")))
    if user_id:
        query = query.where(SiteVisit.user_id == user_id)
    if property_id:
        query = query.where(SiteVisit.property_id == property_id)
    if contact_id:
        query = query.where(SiteVisit.contact_id == contact_id)
    return db.scalars(query.order_by(SiteVisit.scheduled_at).limit(500)).unique().all()


@router.post("", response_model=VisitOut, status_code=201)
def schedule(body: VisitIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    contact = visible(db, user, body.contact_id)
    prop = get_or_404(db, Property, body.property_id, "Property")
    visit = SiteVisit(**body.model_dump(exclude={"user_id"}), user_id=body.user_id or contact.assigned_to_id or user.id)
    visit.meeting_point = visit.meeting_point or prop.society or prop.locality.name
    db.add(visit)
    db.flush()
    timeline.log(db, user, "visit", f"Site visit planned at {prop.title} on {visit.scheduled_at:%d %b %H:%M}", contact.id, property_id=prop.id)
    timeline.advance(db, user, contact.id, "visit")
    if visit.user_id != user.id:
        notify.push(db, visit.user_id, f"Site visit with {contact.name}", f"{prop.title} at {visit.scheduled_at:%d %b %H:%M}", "/visits", "visit")
    audit.record(db, user, "create", "visit", visit.id)
    db.commit()
    db.refresh(visit)
    return visit


@router.patch("/{visit_id}", response_model=VisitOut)
def update_visit(visit_id: int, body: VisitPatch, db: Session = Depends(get_db), user: User = Depends(current_user)):
    visit = _visit(db, user, visit_id)
    changes = body.model_dump(exclude_unset=True)
    followup_at = changes.pop("followup_at", None)
    if "status" in changes and changes["status"] not in VISIT_STATUSES:
        raise bad_request("Unknown visit status")
    reject_nulls(SiteVisit, changes)
    ensure_future(changes.get("scheduled_at"), visit.scheduled_at)
    when = changes.get("scheduled_at") or visit.scheduled_at
    if changes.get("status") in ("completed", "no_show") and when.replace(tzinfo=None) > now() + timedelta(hours=2):
        raise bad_request("This visit has not happened yet. Record the outcome after the visit time")
    check_assignee(db, user, changes.get("user_id"), visit.user_id)
    if "property_id" in changes:
        get_or_404(db, Property, changes["property_id"], "Property")
    status = changes.get("status") if changes.get("status") != visit.status else None
    moved = changes.get("scheduled_at", visit.scheduled_at) != visit.scheduled_at
    handed_over = changes.get("user_id", visit.user_id) != visit.user_id
    for key, value in changes.items():
        setattr(visit, key, value)
    db.flush()
    db.refresh(visit)
    if moved:
        timeline.log(db, user, "visit", f"Site visit at {visit.property.title} moved to {visit.scheduled_at:%d %b %H:%M}", visit.contact_id, property_id=visit.property_id)
    if handed_over and visit.user_id != user.id:
        notify.push(db, visit.user_id, f"Site visit with {visit.contact.name}", f"{visit.property.title} at {visit.scheduled_at:%d %b %H:%M}", "/visits", "visit")
    if status == "completed":
        note = f"Visit done at {visit.property.title}"
        if visit.interest:
            note += f", interest {visit.interest} of 5"
        timeline.log(db, user, "visit", note, visit.contact_id, property_id=visit.property_id)
    if status == "no_show":
        notify.push_owners(db, "Missed site visit", f"{visit.contact.name} did not arrive at {visit.property.title}", "/visits", "alert")
    if followup_at:
        db.add(FollowUp(contact_id=visit.contact_id, user_id=visit.user_id, due_at=followup_at, channel="call",
                        note=visit.next_action or "Post visit follow up"))
    audit.record(db, user, "update", "visit", visit.id, **changes)
    db.commit()
    db.refresh(visit)
    return visit


@router.post("/{visit_id}/check-in", response_model=VisitOut)
def check_in(visit_id: int, body: CheckInIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Optional and consent based. Location is stored only when the employee shares it."""
    visit = _visit(db, user, visit_id)
    visit.checked_in_at = now()
    visit.check_lat, visit.check_lng = body.lat, body.lng
    if visit.status in ("scheduled", "confirmed"):
        visit.status = "confirmed"
    audit.record(db, user, "check_in", "visit", visit.id, shared_location=body.lat is not None)
    db.commit()
    db.refresh(visit)
    return visit
