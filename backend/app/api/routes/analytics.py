from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import day_bounds, now, today
from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.scope import apply_scope, visible_user_ids
from app.models.pipeline import FollowUp, Lead
from app.models.user import User
from app.models.visit import SiteVisit
from app.services.analytics import dataset, geography, kpis, market, money, people, trends

router = APIRouter(tags=["analytics"])


def filters(
    date_from: date | None = None, date_to: date | None = None, zone: str | None = None,
    locality_id: int | None = None, category_id: int | None = None, user_id: int | None = None,
    transaction: str | None = None,
) -> dataset.Filters:
    return dataset.Filters(date_from, date_to, zone, locality_id, category_id, user_id, transaction)


def _load(db: Session, user: User, f: dataset.Filters) -> dataset.Dataset:
    f.user_ids = visible_user_ids(db, user)
    return dataset.load(db, f)


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Home screen: headline numbers, momentum and what needs attention today."""
    ds = _load(db, user, dataset.Filters())
    start, end = day_bounds(today())
    agenda_visits = apply_scope(
        select(SiteVisit).where(SiteVisit.scheduled_at >= start, SiteVisit.scheduled_at < end + timedelta(days=1)),
        SiteVisit.user_id, db, user,
    )
    agenda_followups = apply_scope(
        select(FollowUp).where(FollowUp.status == "pending", FollowUp.due_at < end),
        FollowUp.user_id, db, user,
    )
    hot = apply_scope(
        select(Lead).where(Lead.priority == "hot", Lead.stage.not_in(["converted", "lost"])),
        Lead.assigned_to_id, db, user,
    )
    return {
        "kpis": kpis.build(ds),
        "trend": trends.build(ds),
        "funnel": market.funnel(ds),
        "zones": geography.zones(geography.localities(ds)),
        "leaders": people.scorecards(ds)[:5],
        "visits": [
            {"id": v.id, "at": v.scheduled_at, "status": v.status, "buyer": v.contact.name,
             "property": v.property.title, "locality": v.property.locality.name, "employee": v.user.name}
            for v in db.scalars(agenda_visits.order_by(SiteVisit.scheduled_at).limit(8)).unique()
        ],
        "followups": [
            {"id": f.id, "due_at": f.due_at, "channel": f.channel, "note": f.note, "contact": f.contact.name,
             "contact_id": f.contact_id, "overdue": f.due_at < now(), "employee": f.user.name}
            for f in db.scalars(agenda_followups.order_by(FollowUp.due_at).limit(8)).unique()
        ],
        "hot_leads": [
            {"id": l.id, "contact_id": l.contact_id, "name": l.contact.name, "stage": l.stage,
             "employee": l.assigned_to.name if l.assigned_to else None, "updated_at": l.updated_at}
            for l in db.scalars(hot.order_by(Lead.updated_at.desc()).limit(6)).unique()
        ],
    }


@router.get("/analytics")
def analytics(f: dataset.Filters = Depends(filters), db: Session = Depends(get_db), user: User = Depends(require("reports.view"))):
    ds = _load(db, user, f)
    places = geography.localities(ds)
    return {
        "range": {"from": ds.start, "to": ds.end},
        "kpis": kpis.build(ds),
        "trend": trends.build(ds),
        "localities": places,
        "zones": geography.zones(places),
        "budgets": market.budgets(ds),
        "categories": market.categories(ds),
        "configurations": market.configurations(ds),
        "funnel": market.funnel(ds),
        "sources": market.sources(ds),
        "visits": market.visit_outcomes(ds),
        "people": people.scorecards(ds),
    }


@router.get("/finance/summary")
def finance_summary(f: dataset.Filters = Depends(filters), db: Session = Depends(get_db), user: User = Depends(require("finance.view"))):
    ds = _load(db, user, f)
    return {**money.summary(ds), "by_employee": people.commission_by_employee(ds)}


@router.get("/team/performance")
def team_performance(f: dataset.Filters = Depends(filters), db: Session = Depends(get_db), user: User = Depends(current_user)):
    ds = _load(db, user, f)
    return people.scorecards(ds)
