"""City, locality and category masters. Nothing here is hardcoded in logic."""

from fastapi import APIRouter, Depends
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.errors import bad_request
from app.core.lookup import get_or_404
from app.models.contact import Requirement
from app.models.location import City, Locality, LocalityLink
from app.models.property import Property, PropertyCategory
from app.models.user import User
from app.schemas.locations import (
    CategoryIn, CategoryOut, CityIn, CityOut, LocalityIn, LocalityOut, MergeIn, NeighborsIn,
)
from app.services import audit

router = APIRouter(tags=["masters"])
manage = require("settings.manage")


def _neighbors(db: Session) -> dict[int, list[int]]:
    graph: dict[int, list[int]] = {}
    for link in db.scalars(select(LocalityLink)):
        graph.setdefault(link.locality_id, []).append(link.neighbor_id)
    return graph


def _out(locality: Locality, graph: dict[int, list[int]]) -> LocalityOut:
    return LocalityOut.model_validate(locality).model_copy(update={"neighbor_ids": graph.get(locality.id, [])})


@router.get("/cities", response_model=list[CityOut])
def list_cities(db: Session = Depends(get_db), _: User = Depends(current_user)):
    return db.scalars(select(City).order_by(City.is_default.desc(), City.name)).all()


@router.post("/cities", response_model=CityOut, status_code=201)
def create_city(body: CityIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    city = City(**body.model_dump())
    db.add(city)
    db.flush()
    audit.record(db, actor, "create", "city", city.id, name=city.name)
    db.commit()
    return city


@router.get("/localities", response_model=list[LocalityOut])
def list_localities(city_id: int | None = None, db: Session = Depends(get_db), _: User = Depends(current_user)):
    query = select(Locality).order_by(Locality.zone, Locality.name)
    if city_id:
        query = query.where(Locality.city_id == city_id)
    graph = _neighbors(db)
    return [_out(item, graph) for item in db.scalars(query).unique()]


@router.post("/localities", response_model=LocalityOut, status_code=201)
def create_locality(body: LocalityIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    locality = Locality(**body.model_dump())
    db.add(locality)
    db.flush()
    audit.record(db, actor, "create", "locality", locality.id, name=locality.name)
    db.commit()
    return _out(locality, {})


@router.put("/localities/{locality_id}", response_model=LocalityOut)
def update_locality(locality_id: int, body: LocalityIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    locality = get_or_404(db, Locality, locality_id, "Locality")
    for key, value in body.model_dump().items():
        setattr(locality, key, value)
    audit.record(db, actor, "update", "locality", locality.id, name=locality.name)
    db.commit()
    return _out(locality, _neighbors(db))


@router.put("/localities/{locality_id}/neighbors", response_model=LocalityOut)
def set_neighbors(locality_id: int, body: NeighborsIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    locality = get_or_404(db, Locality, locality_id, "Locality")
    db.execute(delete(LocalityLink).where(
        (LocalityLink.locality_id == locality_id) | (LocalityLink.neighbor_id == locality_id)
    ))
    for neighbor in {n for n in body.neighbor_ids if n != locality_id}:
        db.add_all([
            LocalityLink(locality_id=locality_id, neighbor_id=neighbor),
            LocalityLink(locality_id=neighbor, neighbor_id=locality_id),
        ])
    audit.record(db, actor, "update", "locality_neighbors", locality_id, count=len(body.neighbor_ids))
    db.commit()
    return _out(locality, _neighbors(db))


@router.post("/localities/merge")
def merge_localities(body: MergeIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    """Move every property and buyer preference from source into target."""
    if body.source_id == body.target_id:
        raise bad_request("Choose two different localities")
    source = get_or_404(db, Locality, body.source_id, "Locality")
    target = get_or_404(db, Locality, body.target_id, "Locality")
    moved = db.execute(
        update(Property).where(Property.locality_id == source.id).values(locality_id=target.id)
    ).rowcount
    for req in db.scalars(select(Requirement)).unique():
        if source.id in (req.locality_ids or []):
            req.locality_ids = sorted({target.id if i == source.id else i for i in req.locality_ids})
    source.is_active = False
    target.aliases = sorted({*(target.aliases or []), source.name})
    audit.record(db, actor, "merge", "locality", target.id, source=source.name, properties=moved)
    db.commit()
    return {"moved_properties": moved, "target_id": target.id}


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db), _: User = Depends(current_user)):
    return db.scalars(select(PropertyCategory).order_by(PropertyCategory.group, PropertyCategory.name)).all()


@router.post("/categories", response_model=CategoryOut, status_code=201)
def create_category(body: CategoryIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    category = PropertyCategory(**body.model_dump())
    db.add(category)
    db.flush()
    audit.record(db, actor, "create", "category", category.id, name=category.name)
    db.commit()
    return category


@router.put("/categories/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, body: CategoryIn, db: Session = Depends(get_db), actor: User = Depends(manage)):
    category = get_or_404(db, PropertyCategory, category_id, "Category")
    for key, value in body.model_dump().items():
        setattr(category, key, value)
    audit.record(db, actor, "update", "category", category.id, name=category.name)
    db.commit()
    return category
