from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import day_bounds, now, today
from app.core.database import get_db
from app.core.deps import current_user
from app.core.errors import forbidden
from app.core.validators import ensure_future
from app.core.lookup import get_or_404, reject_nulls
from app.core.scope import apply_scope, can_touch, check_assignee
from app.models.pipeline import FollowUp, Lead
from app.models.user import User
from app.schemas.pipeline import FollowUpIn, FollowUpOut, FollowUpPatch
from app.services import audit, timeline
from app.api.routes.contacts import visible

router = APIRouter(prefix="/followups", tags=["followups"])


def _bucket(query, bucket: str):
    start, end = day_bounds(today())
    pending = FollowUp.status == "pending"
    if bucket == "overdue":
        return query.where(pending, FollowUp.due_at < now()).order_by(FollowUp.due_at)
    if bucket == "today":
        return query.where(pending, FollowUp.due_at >= start, FollowUp.due_at < end).order_by(FollowUp.due_at)
    if bucket == "upcoming":
        return query.where(pending, FollowUp.due_at >= end).order_by(FollowUp.due_at)
    if bucket == "done":
        return query.where(FollowUp.status == "done").order_by(FollowUp.completed_at.desc())
    return query.order_by(FollowUp.due_at.desc())


def _sync_lead(db: Session, lead_id: int | None) -> None:
    """Keep the lead's next follow up pointer accurate."""
    if not lead_id:
        return
    lead = db.get(Lead, lead_id)
    if lead:
        lead.next_followup_at = db.scalar(
            select(func.min(FollowUp.due_at)).where(FollowUp.lead_id == lead_id, FollowUp.status == "pending")
        )


@router.get("", response_model=list[FollowUpOut])
def list_followups(bucket: str = "today", user_id: int | None = None, contact_id: int | None = None,
                   db: Session = Depends(get_db), user: User = Depends(current_user)):
    query = apply_scope(select(FollowUp), FollowUp.user_id, db, user)
    if user_id:
        query = query.where(FollowUp.user_id == user_id)
    if contact_id:
        query = query.where(FollowUp.contact_id == contact_id)
    return db.scalars(_bucket(query, bucket).limit(300)).unique().all()


@router.get("/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(current_user)):
    base = apply_scope(select(FollowUp), FollowUp.user_id, db, user)
    count = lambda q: db.scalar(select(func.count()).select_from(q.subquery())) or 0
    week_ago = now() - timedelta(days=7)
    return {
        "overdue": count(_bucket(base, "overdue")),
        "today": count(_bucket(base, "today")),
        "upcoming": count(_bucket(base, "upcoming")),
        "done_week": count(base.where(FollowUp.status == "done", FollowUp.completed_at >= week_ago)),
    }


@router.post("", response_model=FollowUpOut, status_code=201)
def create_followup(body: FollowUpIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    contact = visible(db, user, body.contact_id)
    lead = None if body.lead_id else timeline.open_lead(db, contact.id)
    lead_id = body.lead_id or (lead.id if lead else None)
    item = FollowUp(**body.model_dump(exclude={"lead_id", "user_id"}), lead_id=lead_id, user_id=body.user_id or user.id)
    db.add(item)
    db.flush()
    _sync_lead(db, lead_id)
    timeline.log(db, user, "followup", f"Follow up planned by {item.channel} on {item.due_at:%d %b %H:%M}", contact.id, lead_id)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/{followup_id}", response_model=FollowUpOut)
def update_followup(followup_id: int, body: FollowUpPatch, db: Session = Depends(get_db), user: User = Depends(current_user)):
    item = get_or_404(db, FollowUp, followup_id, "Follow up")
    if not can_touch(db, user, item.user_id):
        raise forbidden()
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(FollowUp, changes)
    ensure_future(changes.get("due_at"), item.due_at)
    check_assignee(db, user, changes.get("user_id"), item.user_id)
    newly_done = changes.get("status") == "done" and item.status != "done"
    for key, value in changes.items():
        setattr(item, key, value)
    if item.status != "done":
        item.completed_at = None
    if newly_done:
        item.completed_at = now()
        timeline.log(db, user, item.channel, item.outcome or f"Follow up by {item.channel} completed", item.contact_id, item.lead_id)
        timeline.advance(db, user, item.contact_id, "contacted")
    _sync_lead(db, item.lead_id)
    audit.record(db, user, "update", "followup", item.id, **changes)
    db.commit()
    db.refresh(item)
    return item
