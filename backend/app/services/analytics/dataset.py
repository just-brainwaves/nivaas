"""Loads one filtered slice of the business for every analytics section.

Filtering happens once here, so every chart on a page agrees with the others.
"""

from dataclasses import dataclass, field
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import shift_months, today
from app.models.contact import Contact, Requirement
from app.models.deal import Deal, Payment
from app.models.location import Locality
from app.models.pipeline import FollowUp, Lead
from app.models.property import Property
from app.models.user import User
from app.models.visit import SiteVisit


@dataclass
class Filters:
    date_from: date | None = None
    date_to: date | None = None
    zone: str | None = None
    locality_id: int | None = None
    category_id: int | None = None
    user_id: int | None = None
    transaction: str | None = None
    user_ids: list[int] | None = None

    def resolved(self) -> tuple[date, date]:
        end = self.date_to or today()
        start = self.date_from or shift_months(end.replace(day=1), -11)
        return start, end


@dataclass
class Dataset:
    filters: Filters
    start: date
    end: date
    localities: dict[int, Locality]
    properties: list[Property] = field(default_factory=list)
    buyers: list[Contact] = field(default_factory=list)
    sellers: list[Contact] = field(default_factory=list)
    requirements: list[Requirement] = field(default_factory=list)
    leads: list[Lead] = field(default_factory=list)
    visits: list[SiteVisit] = field(default_factory=list)
    deals: list[Deal] = field(default_factory=list)
    payments: list[Payment] = field(default_factory=list)
    followups: list[FollowUp] = field(default_factory=list)
    users: list[User] = field(default_factory=list)

    def in_range(self, moment: datetime | date | None) -> bool:
        if moment is None:
            return False
        day = moment.date() if isinstance(moment, datetime) else moment
        return self.start <= day <= self.end


def _area_ids(f: Filters, localities: dict[int, Locality]) -> set[int] | None:
    if f.locality_id:
        return {f.locality_id} | {l.id for l in localities.values() if l.parent_id == f.locality_id}
    if f.zone:
        return {l.id for l in localities.values() if l.zone == f.zone}
    return None


def _people(f: Filters) -> list[int] | None:
    if f.user_id:
        return [f.user_id] if f.user_ids is None or f.user_id in f.user_ids else []
    return f.user_ids


def load(db: Session, f: Filters) -> Dataset:
    start, end = f.resolved()
    localities = {l.id: l for l in db.scalars(select(Locality)).unique()}
    area = _area_ids(f, localities)
    people = _people(f)
    ds = Dataset(filters=f, start=start, end=end, localities=localities)

    props = select(Property)
    if area is not None:
        props = props.where(Property.locality_id.in_(area))
    if f.category_id:
        props = props.where(Property.category_id == f.category_id)
    if f.transaction:
        props = props.where(Property.transaction == f.transaction)
    ds.properties = list(db.scalars(props).unique())
    prop_ids = {p.id for p in ds.properties}

    contacts = select(Contact)
    if people is not None:
        contacts = contacts.where(Contact.assigned_to_id.in_(people))
    all_contacts = list(db.scalars(contacts).unique())
    ds.buyers = [c for c in all_contacts if c.is_buyer]
    ds.sellers = [c for c in all_contacts if c.is_seller]
    contact_ids = {c.id for c in all_contacts}

    reqs = db.scalars(select(Requirement).where(Requirement.is_active)).unique()
    ds.requirements = [
        r for r in reqs
        if r.contact_id in contact_ids
        and (area is None or bool(area & set(r.locality_ids or [])))
        and (not f.category_id or r.category_id in (None, f.category_id))
        and (not f.transaction or r.transaction == f.transaction)
    ]

    def scoped(model, column):
        query = select(model)
        return query.where(column.in_(people)) if people is not None else query

    ds.leads = list(db.scalars(scoped(Lead, Lead.assigned_to_id)).unique())
    ds.followups = list(db.scalars(scoped(FollowUp, FollowUp.user_id)).unique())
    ds.visits = [v for v in db.scalars(scoped(SiteVisit, SiteVisit.user_id)).unique() if v.property_id in prop_ids]
    ds.deals = [d for d in db.scalars(scoped(Deal, Deal.user_id)).unique() if d.property_id in prop_ids]
    deal_ids = {d.id for d in ds.deals}
    ds.payments = [p for p in db.scalars(select(Payment)) if p.deal_id in deal_ids]

    users = select(User).where(User.is_active)
    if people is not None:
        users = users.where(User.id.in_(people))
    ds.users = list(db.scalars(users).unique())
    return ds
