from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.errors import bad_request, conflict, forbidden
from app.core.lookup import apply_changes, get_or_404, validate_partial
from app.core.scope import apply_scope, can_touch
from app.models.contact import Contact
from app.models.pipeline import Activity, Lead
from app.models.property import Property
from app.models.user import User
from app.schemas.common import Page
from app.schemas.contacts import ContactIn, ContactOut
from app.schemas.pipeline import ActivityOut
from app.schemas.properties import PropertyOut
from app.services import audit, codes, notify, timeline
from app.services import contacts as svc
from app.services import properties as property_svc

router = APIRouter(prefix="/contacts", tags=["contacts"])
ROLE_FLAGS = {"buyer": Contact.is_buyer, "seller": Contact.is_seller, "partner": Contact.is_partner}


class AssignIn(BaseModel):
    user_id: int


def visible(db: Session, user: User, contact_id: int) -> Contact:
    contact = get_or_404(db, Contact, contact_id, "Contact")
    if not can_touch(db, user, contact.assigned_to_id):
        raise forbidden()
    return contact


@router.get("", response_model=Page[ContactOut])
def list_contacts(
    role: str | None = None, q: str | None = None, priority: str | None = None, status: str | None = None,
    source: str | None = None, assigned_to_id: int | None = None,
    page: int = Query(1, ge=1), size: int = Query(30, le=200),
    db: Session = Depends(get_db), user: User = Depends(current_user),
):
    query = apply_scope(select(Contact), Contact.assigned_to_id, db, user)
    if role in ROLE_FLAGS:
        query = query.where(ROLE_FLAGS[role])
    if q:
        like = f"%{q.lower()}%"
        query = query.where(or_(func.lower(Contact.name).like(like), Contact.phone.like(like), func.lower(Contact.code).like(like)))
    if priority:
        query = query.where(Contact.priority == priority)
    if status:
        query = query.where(Contact.status.in_(status.split(",")))
    if source:
        query = query.where(Contact.source == source)
    if assigned_to_id:
        query = query.where(Contact.assigned_to_id == assigned_to_id)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(query.order_by(Contact.updated_at.desc()).offset((page - 1) * size).limit(size)).unique().all()
    return Page(items=[svc.present(db, row) for row in rows], total=total)


@router.get("/check")
def check_duplicate(phone: str, email: str = "", db: Session = Depends(get_db), _: User = Depends(current_user)):
    found = svc.find_existing(db, phone, email)
    return {"exists": bool(found), "contact": {"id": found.id, "name": found.name, "code": found.code} if found else None}


@router.post("", response_model=ContactOut, status_code=201)
def create_contact(body: ContactIn, attach: bool = False, db: Session = Depends(get_db), user: User = Depends(require("contacts.edit"))):
    """Create a contact. With attach=true an existing person just gains the new role."""
    existing = svc.find_existing(db, body.phone, body.email)
    if existing and not attach:
        raise conflict("A contact with this phone or email already exists", contact={
            "id": existing.id, "name": existing.name, "code": existing.code,
        })
    if existing:
        for flag in ("is_buyer", "is_seller", "is_partner"):
            if getattr(body, flag):
                setattr(existing, flag, True)
        svc.ensure_lead(db, existing, user)
        if body.requirement:
            svc.add_requirement(db, existing, user, body.requirement.model_dump())
        audit.record(db, user, "attach_role", "contact", existing.id)
        db.commit()
        return svc.present(db, existing)

    data = body.model_dump(exclude={"requirement"})
    data["phone"] = svc.normalize_phone(body.phone)
    data["assigned_to_id"] = body.assigned_to_id or user.id
    contact = Contact(**data, code=codes.next_code(db, Contact, "contact"), created_by_id=user.id)
    db.add(contact)
    db.flush()
    if contact.is_buyer:
        svc.create_lead_for(db, contact, user)
    if body.requirement:
        svc.add_requirement(db, contact, user, body.requirement.model_dump())
    if contact.assigned_to_id != user.id:
        notify.push(db, contact.assigned_to_id, f"New customer assigned: {contact.name}", link=f"/buyers/{contact.id}", kind="lead")
    audit.record(db, user, "create", "contact", contact.id, name=contact.name)
    db.commit()
    db.refresh(contact)
    return svc.present(db, contact)


@router.get("/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return svc.present(db, visible(db, user, contact_id))


@router.patch("/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: int, body: dict, db: Session = Depends(get_db), user: User = Depends(require("contacts.edit"))):
    contact = visible(db, user, contact_id)
    body = validate_partial(ContactIn, body)
    body.pop("assigned_to_id", None)  # ownership moves through /assign, which checks its own permission
    if "phone" in body:
        body["phone"] = svc.normalize_phone(body["phone"])
    phone_changed = "phone" in body and body["phone"] != contact.phone
    email_changed = bool(body.get("email")) and body["email"].lower() != contact.email.lower()
    if phone_changed and svc.find_existing(db, body["phone"], exclude_id=contact.id):
        raise conflict("Another contact already uses this phone number")
    if email_changed and svc.find_email(db, body["email"], contact.id):
        raise conflict("Another contact already uses this email")
    applied = apply_changes(contact, body, svc.EDITABLE)
    if not (contact.is_buyer or contact.is_seller or contact.is_partner):
        raise bad_request("Keep at least one role: buyer, seller or partner")
    if applied:
        if "is_buyer" in applied:
            svc.ensure_lead(db, contact, user)
        lead = timeline.open_lead(db, contact.id)
        if "priority" in applied and lead:
            lead.priority = contact.priority
        audit.record(db, user, "update", "contact", contact.id, **applied)
    db.commit()
    return svc.present(db, contact)


@router.post("/{contact_id}/assign", response_model=ContactOut)
def assign(contact_id: int, body: AssignIn, db: Session = Depends(get_db), user: User = Depends(require("leads.assign"))):
    contact = visible(db, user, contact_id)
    target = get_or_404(db, User, body.user_id, "Employee")
    previous = contact.assigned_to.name if contact.assigned_to else "nobody"
    contact.assigned_to_id = target.id
    for lead in db.scalars(select(Lead).where(Lead.contact_id == contact.id, Lead.stage.not_in(["converted", "lost"]))).unique():
        lead.assigned_to_id = target.id
        if lead.stage == "new":
            lead.stage = "assigned"
    timeline.log(db, user, "assignment", f"Moved from {previous} to {target.name}", contact.id)
    notify.push(db, target.id, f"{contact.name} is now yours", link=f"/buyers/{contact.id}", kind="lead")
    audit.record(db, user, "assign", "contact", contact.id, to=target.name)
    db.commit()
    return svc.present(db, contact)


@router.get("/{contact_id}/timeline", response_model=list[ActivityOut])
def contact_timeline(contact_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    visible(db, user, contact_id)
    return db.scalars(
        select(Activity).where(Activity.contact_id == contact_id).order_by(Activity.at.desc()).limit(200)
    ).unique().all()


@router.get("/{contact_id}/properties", response_model=list[PropertyOut])
def owned_properties(contact_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    visible(db, user, contact_id)
    rows = db.scalars(
        select(Property).where(or_(Property.owner_id == contact_id, Property.partner_id == contact_id))
    ).unique().all()
    return [property_svc.present(row, user) for row in rows]
