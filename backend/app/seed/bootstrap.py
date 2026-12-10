"""Creates the masters every installation needs, then optional demo data."""

import logging
import secrets
import math
from app.core.config import settings

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import DEFAULT_ROLES
from app.core.security import hash_password
from app.models.location import City, Locality, LocalityLink
from app.models.property import PropertyCategory
from app.models.user import Role, User
from app.models.whatsapp import WaTemplate
from app.seed import vadodara

log = logging.getLogger("nivaas.seed")
NEARBY_KM = 2.8


def _km(a: Locality, b: Locality) -> float:
    lat = math.radians((a.lat + b.lat) / 2)
    dx = (b.lng - a.lng) * 111.32 * math.cos(lat)
    dy = (b.lat - a.lat) * 110.57
    return math.hypot(dx, dy)


def _roles(db: Session) -> dict[str, Role]:
    roles = {}
    for key, spec in DEFAULT_ROLES.items():
        role = Role(key=key, **spec)
        db.add(role)
        roles[key] = role
    db.flush()
    return roles


def _localities(db: Session) -> None:
    city = db.scalar(select(City).order_by(City.id)) or City(**vadodara.CITY)
    db.add(city)
    db.flush()
    places = []
    for name, zone, pin, lat, lng, aliases, _ in vadodara.LOCALITIES:
        place = Locality(city_id=city.id, name=name, zone=zone, pincode=pin, lat=lat, lng=lng, aliases=aliases)
        db.add(place)
        places.append(place)
    db.flush()
    for a in places:
        for b in places:
            if a.id != b.id and _km(a, b) <= NEARBY_KM:
                db.add(LocalityLink(locality_id=a.id, neighbor_id=b.id))


def ensure_masters(db: Session) -> None:
    """Localities, property types and message templates. Without these no listing can be created."""
    if not db.scalar(select(Locality.id).limit(1)):
        _localities(db)
    if not db.scalar(select(PropertyCategory.id).limit(1)):
        for name, group, has_bhk in vadodara.CATEGORIES:
            db.add(PropertyCategory(name=name, group=group, has_bhk=has_bhk))
    if not db.scalar(select(WaTemplate.id).limit(1)):
        for name, category, body in vadodara.TEMPLATES:
            db.add(WaTemplate(name=name, category=category, body=body))
    db.flush()


def load_demo(db: Session) -> bool:
    """Fills an empty business with a year of sample activity, owned by the existing owner account."""
    from app.models.property import Property
    if db.scalar(select(Property.id).limit(1)):
        return False
    ensure_masters(db)
    from app.seed.demo import build
    build(db)
    db.commit()
    log.info("Demo business created")
    return True


def bootstrap(db: Session, with_demo: bool, seed_now: bool = True) -> None:
    if not db.scalar(select(Role.id).limit(1)):
        _create(db, with_demo)
    ensure_masters(db)
    db.commit()
    if with_demo and seed_now:
        load_demo(db)


def _create(db: Session, with_demo: bool) -> None:
    log.info("Fresh database, creating roles and the owner")
    roles = _roles(db)
    db.add(City(**vadodara.CITY))
    if with_demo and not settings.owner_password:
        owner = User(name="Harsh Mehta", email="owner@nivaas.app", title="Founder", phone="9824000001",
                     password_hash=hash_password("nivaas123"), role_id=roles["owner"].id, accent="#6d5dfc", monthly_target=0)
    else:
        password = settings.owner_password
        if not password:
            password = secrets.token_urlsafe(9)
            log.warning("No OWNER_PASSWORD set. Owner %s was given the one time password: %s  Change it from My profile.", settings.owner_email, password)
        owner = User(name=settings.owner_name, email=settings.owner_email.strip().lower(), title="Owner", phone="",
                     password_hash=hash_password(password), role_id=roles["owner"].id, accent="#5b4cf0", monthly_target=0)
    db.add(owner)
    db.commit()
