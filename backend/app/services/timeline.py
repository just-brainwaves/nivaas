"""Customer timeline helpers shared by leads, visits, deals and WhatsApp."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.pipeline import LEAD_STAGES, Activity, Lead
from app.models.user import User


def log(
    db: Session,
    user: User | None,
    kind: str,
    summary: str,
    contact_id: int | None = None,
    lead_id: int | None = None,
    property_id: int | None = None,
) -> Activity:
    entry = Activity(
        user_id=user.id if user else None,
        kind=kind,
        summary=summary,
        contact_id=contact_id,
        lead_id=lead_id,
        property_id=property_id,
    )
    db.add(entry)
    return entry


def open_lead(db: Session, contact_id: int) -> Lead | None:
    return db.scalar(
        select(Lead)
        .where(Lead.contact_id == contact_id, Lead.stage.not_in(["converted", "lost"]))
        .order_by(Lead.updated_at.desc())
    )


def advance(db: Session, user: User | None, contact_id: int, stage: str) -> None:
    """Move the open lead forward, never backwards."""
    lead = open_lead(db, contact_id)
    if not lead or stage not in LEAD_STAGES:
        return
    if LEAD_STAGES.index(stage) > LEAD_STAGES.index(lead.stage):
        old = lead.stage
        lead.stage = stage
        if stage == "converted":
            lead.converted_at = now()
        log(db, user, "stage", f"Lead moved from {old} to {stage}", contact_id, lead.id)
