import re

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.contact import Contact, Requirement
from app.models.pipeline import Lead
from app.models.property import Property
from app.models.user import User
from app.schemas.contacts import ContactIn, ContactOut
from app.services import timeline

EDITABLE = set(ContactIn.model_fields) - {"requirement"}


def normalize_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits


def find_existing(db: Session, phone: str, email: str = "", exclude_id: int | None = None) -> Contact | None:
    phone = normalize_phone(phone)
    checks = [Contact.phone == phone, Contact.alt_phone == phone, Contact.whatsapp == phone]
    if email:
        checks.append(func.lower(Contact.email) == email.lower())
    query = select(Contact).where(or_(*checks))
    if exclude_id:
        query = query.where(Contact.id != exclude_id)
    return db.scalar(query)


def find_email(db: Session, email: str, exclude_id: int) -> Contact | None:
    return db.scalar(select(Contact).where(func.lower(Contact.email) == email.lower(), Contact.id != exclude_id))


def ensure_lead(db: Session, contact: Contact, user: User) -> None:
    """Someone who becomes a buyer later still has to show up in the pipeline."""
    if contact.is_buyer and not db.scalar(select(Lead.id).where(Lead.contact_id == contact.id).limit(1)):
        create_lead_for(db, contact, user)


def present(db: Session, contact: Contact) -> ContactOut:
    reqs = db.scalar(select(func.count()).where(Requirement.contact_id == contact.id, Requirement.is_active)) or 0
    props = db.scalar(select(func.count()).where(Property.owner_id == contact.id)) or 0
    return ContactOut.model_validate(contact).model_copy(update={"requirement_count": reqs, "property_count": props})


def add_requirement(db: Session, contact: Contact, user: User, data: dict) -> Requirement:
    contact.is_buyer = True
    req = Requirement(**data, contact_id=contact.id)
    db.add(req)
    db.flush()
    lead = timeline.open_lead(db, contact.id)
    if lead and not lead.requirement_id:
        lead.requirement_id = req.id
    timeline.log(db, user, "requirement", f"Requirement added: {req.label or req.transaction}", contact.id)
    return req


def create_lead_for(db: Session, contact: Contact, user: User) -> Lead:
    lead = Lead(
        contact_id=contact.id,
        stage="assigned" if contact.assigned_to_id else "new",
        priority=contact.priority,
        source=contact.source,
        assigned_to_id=contact.assigned_to_id,
    )
    db.add(lead)
    db.flush()
    timeline.log(db, user, "lead", f"Lead opened from {contact.source.replace('_', ' ')}", contact.id, lead.id)
    return lead
