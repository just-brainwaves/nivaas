from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, object_session

from app.core.scope import can_touch

from app.models.location import City, Locality
from app.models.property import Property, PropertyCategory, PropertyHistory
from app.models.user import User
from app.schemas.properties import PropertyIn, PropertyOut

TRACKED = {"asking_price", "rent", "status"}
EDITABLE = set(PropertyIn.model_fields)
PRIVATE_FIELDS = {"owner_id", "address", "landmarks", "brokerage_terms", "lat", "lng", "floor_price", "expected_price"}


def seller_visible(prop: Property, user: User) -> bool:
    """Seller contact and the exact address stay with whoever handles that seller.

    Everyone else can still market the listing, but the deal has to come
    through the company, not around it.
    """
    if prop.added_by_id == user.id:
        return True
    db = object_session(prop)
    owner_handler = prop.owner.assigned_to_id if prop.owner else prop.added_by_id
    return db is None or can_touch(db, user, owner_handler)


def present(prop: Property, user: User, match_count: int | None = None) -> PropertyOut:
    out = PropertyOut.model_validate(prop)
    hidden: dict = {} if user.can("properties.floor_price") else {"floor_price": None, "expected_price": None}
    if not seller_visible(prop, user):
        locality = prop.locality
        hidden |= {
            "owner": out.owner.model_copy(update={"phone": "", "name": "Private seller"}) if out.owner else None,
            "owner_id": None, "address": "", "landmarks": "", "brokerage_terms": "",
            "lat": locality.lat if locality else None, "lng": locality.lng if locality else None,
            "seller_hidden": True,
        }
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


def fit_category(db: Session, prop: Property) -> None:
    """Land, shops and offices have no BHK, whatever an old form or import sent."""
    category = db.get(PropertyCategory, prop.category_id)
    if category and not category.has_bhk:
        prop.bhk = None
        if category.group == "land":
            prop.floor = prop.total_floors = prop.carpet_area = prop.builtup_area = None
            prop.bathrooms = prop.age_years = None
            prop.parking, prop.lift, prop.furnishing = 0, False, "unfurnished"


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
    fit_category(db, prop)
    return applied


MATCH_FIELDS = {"asking_price", "rent", "bhk", "locality_id", "category_id", "transaction", "parking", "carpet_area", "status"}
