"""Notifications, settings, audit trail and the offline sync handshake."""

from fastapi import APIRouter, Depends
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.errors import bad_request
from app.models.system import AuditLog, Notification
from app.models.user import User
from app.services import audit, settings_store

router = APIRouter(tags=["system"])
EDITABLE_SETTINGS = {"matching", "company", "whatsapp", "assistant"}


@router.get("/notifications")
def notifications(limit: int = 40, db: Session = Depends(get_db), user: User = Depends(current_user)):
    rows = db.scalars(
        select(Notification).where(Notification.user_id == user.id).order_by(Notification.at.desc()).limit(limit)
    ).all()
    unread = db.scalar(select(func.count()).where(Notification.user_id == user.id, Notification.is_read.is_(False))) or 0
    return {
        "unread": unread,
        "items": [
            {"id": n.id, "kind": n.kind, "title": n.title, "body": n.body, "link": n.link, "is_read": n.is_read, "at": n.at}
            for n in rows
        ],
    }


@router.post("/notifications/read")
def mark_read(db: Session = Depends(get_db), user: User = Depends(current_user)):
    db.execute(update(Notification).where(Notification.user_id == user.id).values(is_read=True))
    db.commit()
    return {"ok": True}


@router.get("/settings/{key}")
def read_setting(key: str, db: Session = Depends(get_db), _: User = Depends(current_user)):
    if key not in EDITABLE_SETTINGS:
        raise bad_request("Unknown setting")
    return settings_store.get(db, key)


@router.put("/settings/{key}")
def write_setting(key: str, body: dict, db: Session = Depends(get_db), user: User = Depends(require("settings.manage"))):
    if key not in EDITABLE_SETTINGS:
        raise bad_request("Unknown setting")
    value = settings_store.put(db, key, body)
    audit.record(db, user, "update", "setting", None, key=key)
    db.commit()
    return value


@router.get("/audit")
def audit_trail(limit: int = 100, entity: str | None = None, db: Session = Depends(get_db), _: User = Depends(require("audit.view"))):
    query = select(AuditLog).order_by(AuditLog.at.desc()).limit(min(limit, 500))
    if entity:
        query = query.where(AuditLog.entity == entity)
    names = {u.id: u.name for u in db.scalars(select(User)).unique()}
    return [
        {"id": a.id, "at": a.at, "user": names.get(a.user_id, "System"), "action": a.action, "entity": a.entity,
         "entity_id": a.entity_id, "via": a.via, "detail": a.detail}
        for a in db.scalars(query)
    ]


@router.get("/sync/ping")
def ping(_: User = Depends(current_user)):
    """Lets the client confirm connectivity and server time before replaying queued writes."""
    return {"ok": True, "server_time": now()}


@router.post("/demo-data")
def load_demo_data(db: Session = Depends(get_db), user: User = Depends(require("settings.manage"))):
    """Starts loading sample listings, buyers, deals and activity. Only into an empty business. Poll GET for progress."""
    from app.models.property import Property
    from app.seed import demo_job
    if db.scalar(select(Property.id).limit(1)):
        raise bad_request("Sample data can only be loaded while the business has no listings")
    demo_job.start()
    audit.record(db, user, "load", "demo_data", None)
    db.commit()
    return demo_job.state


@router.get("/demo-data")
def demo_data_status(db: Session = Depends(get_db), _: User = Depends(require("settings.manage"))):
    from app.models.property import Property
    from app.seed import demo_job
    return {**demo_job.state, "properties": db.scalar(select(func.count(Property.id)))}
