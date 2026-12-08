from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.database import get_db
from app.core.deps import require
from app.core.errors import bad_request, conflict
from app.core.lookup import get_or_404, validate_partial
from app.models.location import Locality
from app.models.matching import PropertyMatch
from app.models.property import Property, PropertyHistory
from app.models.user import User
from app.schemas.common import Page
from app.schemas.properties import HistoryOut, PropertyIn, PropertyOut, StatusIn, check_property
from app.services import audit, codes
from app.services import properties as svc
from app.services.matching import engine

router = APIRouter(prefix="/properties", tags=["properties"])
viewer = require("properties.view")
editor = require("properties.edit")

SORTS = {
    "newest": Property.created_at.desc(),
    "price_asc": Property.asking_price.asc(),
    "price_desc": Property.asking_price.desc(),
    "area_desc": Property.carpet_area.desc(),
}


def _filtered(
    q: str | None, status: str | None, transaction: str | None, category_id: int | None,
    locality_id: int | None, zone: str | None, bhk: int | None, price_min: float | None, price_max: float | None,
):
    query = select(Property).join(Locality, Property.locality_id == Locality.id)
    if q:
        like = f"%{q.lower()}%"
        query = query.where(or_(
            func.lower(Property.title).like(like), func.lower(Property.society).like(like),
            func.lower(Property.code).like(like), func.lower(Locality.name).like(like),
        ))
    if status:
        query = query.where(Property.status.in_(status.split(",")))
    if transaction:
        query = query.where(Property.transaction == transaction)
    if category_id:
        query = query.where(Property.category_id == category_id)
    if locality_id:
        query = query.where(Property.locality_id == locality_id)
    if zone:
        query = query.where(Locality.zone == zone)
    if bhk:
        query = query.where(Property.bhk >= 5 if bhk >= 5 else Property.bhk == bhk)
    if price_min:
        query = query.where(Property.asking_price >= price_min)
    if price_max:
        query = query.where(Property.asking_price <= price_max)
    return query


@router.get("", response_model=Page[PropertyOut])
def list_properties(
    q: str | None = None, status: str | None = None, transaction: str | None = None,
    category_id: int | None = None, locality_id: int | None = None, zone: str | None = None,
    bhk: int | None = None, price_min: float | None = None, price_max: float | None = None,
    sort: str = "newest", page: int = Query(1, ge=1), size: int = Query(24, le=200),
    db: Session = Depends(get_db), user: User = Depends(viewer),
):
    query = _filtered(q, status, transaction, category_id, locality_id, zone, bhk, price_min, price_max)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(query.order_by(SORTS.get(sort, SORTS["newest"])).offset((page - 1) * size).limit(size)).unique().all()
    counts = dict(db.execute(
        select(PropertyMatch.property_id, func.count())
        .where(PropertyMatch.property_id.in_([r.id for r in rows]), PropertyMatch.state != "dismissed")
        .group_by(PropertyMatch.property_id)
    ).all())
    return Page(items=[svc.present(r, user, counts.get(r.id, 0)) for r in rows], total=total)


@router.get("/map")
def property_map(
    status: str | None = "available,on_hold,negotiation", transaction: str | None = None,
    zone: str | None = None, db: Session = Depends(get_db), user: User = Depends(viewer),
):
    query = _filtered(None, status, transaction, None, None, zone, None, None, None)
    pins = []
    for p in db.scalars(query).unique():
        exact = svc.seller_visible(p, user)
        lat, lng = (p.lat, p.lng) if exact else (p.locality.lat, p.locality.lng)
        if lat and lng:
            pins.append({"id": p.id, "code": p.code, "title": p.title, "lat": lat, "lng": lng, "price": p.effective_price,
                         "transaction": p.transaction, "bhk": p.bhk, "status": p.status, "locality": p.locality.name,
                         "image": next((i for i in p.images or [] if not i.lower().endswith((".mp4", ".mov", ".webm"))), None), "approximate": not exact})
    return pins


@router.get("/compare", response_model=list[PropertyOut])
def compare(ids: str, db: Session = Depends(get_db), user: User = Depends(viewer)):
    wanted = [int(i) for i in ids.split(",") if i.strip().isdigit()][:4]
    rows = db.scalars(select(Property).where(Property.id.in_(wanted))).unique().all()
    return [svc.present(r, user) for r in rows]


@router.get("/{property_id}", response_model=PropertyOut)
def get_property(property_id: int, db: Session = Depends(get_db), user: User = Depends(viewer)):
    return svc.present(get_or_404(db, Property, property_id, "Property"), user)


@router.post("", response_model=PropertyOut, status_code=201)
def create_property(body: PropertyIn, force: bool = False, db: Session = Depends(get_db), user: User = Depends(editor)):
    if not force and (dupes := svc.find_duplicates(db, body)):
        raise conflict("This looks like a property already on record", duplicates=[
            {"id": d.id, "code": d.code, "title": d.title} for d in dupes
        ])
    prop = Property(**body.model_dump(), code=codes.next_code(db, Property, "property"), added_by_id=user.id)
    svc.fill_location(db, prop)
    svc.fit_category(db, prop)
    db.add(prop)
    db.flush()
    matches = engine.announce_new_property(db, prop)
    audit.record(db, user, "create", "property", prop.id, code=prop.code, matches=matches)
    db.commit()
    db.refresh(prop)
    return svc.present(prop, user, matches)


@router.patch("/{property_id}", response_model=PropertyOut)
def update_property(property_id: int, body: dict, db: Session = Depends(get_db), user: User = Depends(editor)):
    prop = get_or_404(db, Property, property_id, "Property")
    changes = validate_partial(PropertyIn, body)
    if not svc.seller_visible(prop, user):
        # These come back blank for this person, so an edit form must not wipe them
        for key in svc.PRIVATE_FIELDS:
            changes.pop(key, None)
    if not user.can("properties.floor_price"):
        changes.pop("floor_price", None)
        changes.pop("expected_price", None)
    merged = {key: getattr(prop, key) for key in svc.EDITABLE} | changes
    try:
        check_property(merged)
    except ValueError as error:
        raise bad_request(str(error)) from error
    applied = svc.apply_update(db, prop, changes, user)
    if applied:
        db.flush()
        if svc.MATCH_FIELDS & applied.keys():
            engine.announce_new_property(db, prop)
        audit.record(db, user, "update", "property", prop.id, **applied)
    db.commit()
    db.refresh(prop)
    return svc.present(prop, user)


@router.post("/{property_id}/status", response_model=PropertyOut)
def change_status(property_id: int, body: StatusIn, db: Session = Depends(get_db), user: User = Depends(editor)):
    prop = get_or_404(db, Property, property_id, "Property")
    svc.apply_update(db, prop, {"status": body.status}, user)
    audit.record(db, user, "status", "property", prop.id, status=body.status)
    db.commit()
    return svc.present(prop, user)


@router.post("/{property_id}/reconfirm", response_model=PropertyOut)
def reconfirm(property_id: int, db: Session = Depends(get_db), user: User = Depends(editor)):
    prop = get_or_404(db, Property, property_id, "Property")
    prop.reconfirmed_at = now()
    db.add(PropertyHistory(property_id=prop.id, field="reconfirmed", user_id=user.id))
    if prop.status == "expired":
        svc.apply_update(db, prop, {"status": "available"}, user)
    audit.record(db, user, "reconfirm", "property", prop.id)
    db.commit()
    return svc.present(prop, user)


@router.get("/{property_id}/history", response_model=list[HistoryOut])
def history(property_id: int, db: Session = Depends(get_db), _: User = Depends(viewer)):
    return db.scalars(
        select(PropertyHistory).where(PropertyHistory.property_id == property_id).order_by(PropertyHistory.at.desc())
    ).all()
