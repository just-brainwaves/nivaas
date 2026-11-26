from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.location import City, Locality
from app.models.property import Property, PropertyHistory
from app.models.user import User
from app.schemas.properties import PropertyIn, PropertyOut

TRACKED = {"asking_price", "rent", "status"}
EDITABLE = set(PropertyIn.model_fields)


def present(prop: Property, user: User, match_count: int | None = None) -> PropertyOut:
    out = PropertyOut.model_validate(prop)
    hidden = {} if user.can("properties.floor_price") else {"floor_price": None}
    return out.model_copy(update={**hidden, "match_count": match_count})


def default_city_id(db: Session) -> int:
    return db.scalar(select(City.id).order_by(City.is_default.desc(), City.id))


def find_duplicates(db: Session, data: PropertyIn, exclude_id: int | None = None) -> list[Property]:
    """Same locality and same society or address with the same configuration."""
    checks = []
    if data.society:
        checks.append(func.lower(Property.society) == data.society.lower())
    if data.address:
        checks.append(func.lower(Property.address) == data.address.lower())
    if not checks:
        return []
    query = select(Property).where(
        Property.locality_id == data.locality_id,
        Property.transaction == data.transaction,
        or_(*checks),
    )
    if data.bhk is not None:
        query = query.where(Property.bhk == data.bhk)
    if data.floor is not None:
        query = query.where(Property.floor == data.floor)
    if exclude_id:
        query = query.where(Property.id != exclude_id)
    return list(db.scalars(query.limit(5)).unique())


def fill_location(db: Session, prop: Property) -> None:
    locality = db.get(Locality, prop.locality_id)
    if locality:
        prop.city_id = locality.city_id
        prop.lat = prop.lat or locality.lat
        prop.lng = prop.lng or locality.lng
        prop.pincode = prop.pincode or locality.pincode
    elif not prop.city_id:
        prop.city_id = default_city_id(db)


def apply_update(db: Session, prop: Property, changes: dict, user: User) -> dict:
    applied = {}
    for key, value in changes.items():
        if key not in EDITABLE or getattr(prop, key) == value:
            continue
        if key in TRACKED:
            db.add(PropertyHistory(
                property_id=prop.id, field=key, user_id=user.id,
                old_value=str(getattr(prop, key) or ""), new_value=str(value or ""),
            ))
        setattr(prop, key, value)
        applied[key] = value
    if "locality_id" in applied:
        fill_location(db, prop)
    return applied


MATCH_FIELDS = {"asking_price", "rent", "bhk", "locality_id", "category_id", "transaction", "parking", "carpet_area", "status"}
