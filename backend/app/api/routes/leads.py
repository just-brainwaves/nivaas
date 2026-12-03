from fastapi import APIRouter, Depends
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.database import get_db
from app.core.deps import current_user
from app.core.errors import bad_request, forbidden
from app.core.lookup import get_or_404, reject_nulls
from app.core.scope import apply_scope, can_touch
from app.models.contact import Contact, Requirement
from app.models.pipeline import LEAD_STAGES, Activity, Lead
from app.models.user import User
from app.schemas.pipeline import ActivityIn, ActivityOut, ActivityPatch, LeadIn, LeadOut, LeadPatch
from app.services import audit, notify, timeline
from app.api.routes.contacts import visible

router = APIRouter(tags=["leads"])


def _lead(db: Session, user: User, lead_id: int) -> Lead:
    lead = get_or_404(db, Lead, lead_id, "Lead")
    if not can_touch(db, user, lead.assigned_to_id):
        raise forbidden()
    return lead


@router.get("/leads", response_model=list[LeadOut])
def list_leads(
    stage: str | None = None, priority: str | None = None, source: str | None = None,
    assigned_to_id: int | None = None, contact_id: int | None = None, q: str | None = None,
    db: Session = Depends(get_db), user: User = Depends(current_user),
):
    query = apply_scope(select(Lead).join(Contact), Lead.assigned_to_id, db, user)
    if stage:
        query = query.where(Lead.stage.in_(stage.split(",")))
    if priority:
        query = query.where(Lead.priority == priority)
    if source:
        query = query.where(Lead.source == source)
    if assigned_to_id:
        query = query.where(Lead.assigned_to_id == assigned_to_id)
    if contact_id:
        query = query.where(Lead.contact_id == contact_id)
    if q:
        like = f"%{q.lower()}%"
        query = query.where(or_(func.lower(Contact.name).like(like), Contact.phone.like(like)))
    return db.scalars(query.order_by(Lead.updated_at.desc()).limit(600)).unique().all()


@router.post("/leads", response_model=LeadOut, status_code=201)
def create_lead(body: LeadIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    contact = visible(db, user, body.contact_id)
    lead = Lead(**body.model_dump())
    lead.assigned_to_id = lead.assigned_to_id or contact.assigned_to_id or user.id
    db.add(lead)
    db.flush()
    timeline.log(db, user, "lead", "New enquiry opened", contact.id, lead.id)
    audit.record(db, user, "create", "lead", lead.id)
    db.commit()
    return lead


@router.patch("/leads/{lead_id}", response_model=LeadOut)
def update_lead(lead_id: int, body: LeadPatch, db: Session = Depends(get_db), user: User = Depends(current_user)):
    lead = _lead(db, user, lead_id)
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(Lead, changes)
    if changes.get("requirement_id"):
        requirement = get_or_404(db, Requirement, changes["requirement_id"], "Requirement")
        if requirement.contact_id != lead.contact_id:
            raise bad_request("That requirement belongs to another customer")

    if changes.get("stage", lead.stage) != lead.stage:
        stage = changes["stage"]
        if stage not in LEAD_STAGES:
            raise bad_request("Unknown stage")
        if stage == "lost" and not (changes.get("lost_reason") or lead.lost_reason):
            raise bad_request("Please give a reason before marking a lead as lost")
        timeline.log(db, user, "stage", f"Lead moved from {lead.stage} to {stage}", lead.contact_id, lead.id)
        lead.converted_at = None
        if stage != "lost":
            lead.lost_reason = ""
        if stage == "converted":
            lead.converted_at = now()
            lead.contact.status = "converted"
        elif stage == "lost":
            lead.contact.status = "lost"
        else:
            lead.contact.status = "active"

    if "assigned_to_id" in changes and changes["assigned_to_id"] != lead.assigned_to_id:
        if not user.can("leads.assign"):
            raise forbidden("Only managers can reassign leads")
        target = get_or_404(db, User, changes["assigned_to_id"], "Employee")
        lead.contact.assigned_to_id = target.id
        timeline.log(db, user, "assignment", f"Lead handed to {target.name}", lead.contact_id, lead.id)
        notify.push(db, target.id, f"Lead assigned: {lead.contact.name}", link=f"/buyers/{lead.contact_id}", kind="lead")

    if "priority" in changes:
        lead.contact.priority = changes["priority"]

    for key, value in changes.items():
        setattr(lead, key, value)
    audit.record(db, user, "update", "lead", lead.id, **changes)
    db.commit()
    db.refresh(lead)
    return lead


@router.post("/leads/{lead_id}/revive", response_model=LeadOut)
def revive(lead_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    lead = _lead(db, user, lead_id)
    lead.stage, lead.lost_reason = "contacted", ""
    lead.contact.status = "active"
    timeline.log(db, user, "stage", "Lead revived", lead.contact_id, lead.id)
    audit.record(db, user, "revive", "lead", lead.id)
    db.commit()
    return lead


@router.post("/activities", response_model=ActivityOut, status_code=201)
def add_activity(body: ActivityIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    visible(db, user, body.contact_id)
    entry = timeline.log(db, user, body.kind, body.summary, body.contact_id, body.lead_id, body.property_id)
    if body.kind in ("call", "whatsapp", "meeting"):
        timeline.advance(db, user, body.contact_id, "contacted")
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/activities/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: int, body: ActivityPatch, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Fix a note you wrote. Managers can correct their team. System entries stay as they are."""
    entry = get_or_404(db, Activity, activity_id, "Timeline entry")
    if entry.contact_id:
        visible(db, user, entry.contact_id)
    if entry.user_id != user.id and not (user.can("leads.assign") and can_touch(db, user, entry.user_id)):
        raise forbidden("Only the person who wrote this or their manager can edit it")
    if entry.kind not in ("call", "meeting", "note"):
        raise bad_request("Automatic timeline entries cannot be edited")
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(Activity, changes)
    for key, value in changes.items():
        setattr(entry, key, value)
    audit.record(db, user, "update", "activity", entry.id, **changes)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/activities", response_model=list[ActivityOut])
def recent_activities(limit: int = 30, db: Session = Depends(get_db), user: User = Depends(current_user)):
    query = apply_scope(select(Activity), Activity.user_id, db, user)
    return db.scalars(query.order_by(Activity.at.desc()).limit(limit)).unique().all()
