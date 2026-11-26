"""Controlled business functions the assistant may call.

The assistant never sees the database directly. Each tool runs a fixed,
permission checked query and returns facts plus the records behind them,
so every number in a reply can be traced to its source.
"""

from collections import Counter

from sqlalchemy import select

from app.core.clock import now
from app.models.contact import Contact, Requirement
from app.models.deal import Deal
from app.models.location import Locality
from app.models.pipeline import FollowUp
from app.models.property import Property
from app.models.visit import SiteVisit
from app.services import finance
from app.services.analytics import dataset, kpis, people
from app.services.assistant.context import ToolContext, ToolResult, period_range
from app.services.assistant.entities import Entities
from app.services.matching import engine

LIVE = ["available", "on_hold", "negotiation"]


def _scoped(ctx: ToolContext, query, column):
    return query if ctx.allowed is None else query.where(column.in_(ctx.allowed))


def property_search(ctx: ToolContext, e: Entities) -> ToolResult:
    query = select(Property).where(Property.status.in_(LIVE))
    if e.localities:
        query = query.where(Property.locality_id.in_([l.id for l in e.localities]))
    if e.bhk:
        query = query.where(Property.bhk == e.bhk)
    if e.transaction:
        query = query.where(Property.transaction != "sale")
        price = Property.rent
    else:
        price = Property.asking_price
    if e.budget_max:
        query = query.where(price <= e.budget_max)
    if e.budget_min:
        query = query.where(price >= e.budget_min)
    rows = list(ctx.db.scalars(query.order_by(price)).unique())
    return ToolResult(
        facts={"count": len(rows), "area": ", ".join(l.name for l in e.localities),
               "cheapest": rows[0].effective_price if rows else None, "bhk": e.bhk, "budget": e.budget_max},
        records=[{"title": p.title, "subtitle": f"{p.code} · {p.locality.name}", "value": p.effective_price,
                  "link": f"/properties/{p.id}"} for p in rows[:8]],
        source="Available stock filtered by " + (", ".join(e.describe()) or "status only"),
    )


def demand_by_area(ctx: ToolContext, e: Entities) -> ToolResult:
    reqs = ctx.db.scalars(_scoped(ctx, select(Requirement).join(Contact).where(Requirement.is_active), Contact.assigned_to_id)).unique()
    tally: Counter = Counter()
    names = {loc.id: loc.name for loc in ctx.db.scalars(select(Locality)).unique()}
    for req in reqs:
        for locality_id in req.locality_ids or []:
            tally[locality_id] += 1
    top = [(names.get(i, "Unknown"), n) for i, n in tally.most_common(6)]
    return ToolResult(
        facts={"top": top[0][0] if top else None, "count": top[0][1] if top else 0, "ranking": top},
        records=[{"title": name, "subtitle": "Active buyer requirements", "value": n} for name, n in top],
        source="Active buyer requirements grouped by preferred locality",
        chart={"type": "bar", "data": [{"label": name, "value": n} for name, n in top]},
    )


def deals_summary(ctx: ToolContext, e: Entities) -> ToolResult:
    start, end, label = period_range(e.period)
    query = _scoped(ctx, select(Deal).where(Deal.stage == "closed", Deal.closed_at >= start, Deal.closed_at < end), Deal.user_id)
    deals = list(ctx.db.scalars(query).unique())
    value = sum(finance.deal_value(d) for d in deals)
    brokerage = sum(finance.money(d)["expected"] for d in deals)
    return ToolResult(
        facts={"count": len(deals), "value": value, "brokerage": brokerage, "period": label},
        records=[{"title": d.property.title, "subtitle": f"{d.code} · {d.buyer.name}", "value": finance.deal_value(d),
                  "link": f"/deals/{d.id}"} for d in deals[:8]],
        source=f"Deals marked closed between {start:%d %b} and {end:%d %b %Y}",
    )


def pending_followups(ctx: ToolContext, e: Entities) -> ToolResult:
    query = _scoped(ctx, select(FollowUp).where(FollowUp.status == "pending", FollowUp.due_at < now()), FollowUp.user_id)
    items = list(ctx.db.scalars(query).unique())
    by_person = Counter(f.user.name for f in items)
    ranking = by_person.most_common(6)
    return ToolResult(
        facts={"count": len(items), "people": len(by_person), "ranking": ranking},
        records=[{"title": name, "subtitle": "Overdue follow ups", "value": n, "link": "/followups"} for name, n in ranking],
        source="Pending follow ups whose due time has passed",
        chart={"type": "bar", "data": [{"label": n, "value": c} for n, c in ranking]},
    )


def visits(ctx: ToolContext, e: Entities) -> ToolResult:
    start, end, label = period_range(e.period, default="today")
    query = _scoped(ctx, select(SiteVisit).where(
        SiteVisit.scheduled_at >= start, SiteVisit.scheduled_at < end,
        SiteVisit.status.in_(["scheduled", "confirmed", "completed", "rescheduled"]),
    ), SiteVisit.user_id)
    rows = list(ctx.db.scalars(query.order_by(SiteVisit.scheduled_at)).unique())
    return ToolResult(
        facts={"count": len(rows), "period": label},
        records=[{"title": f"{v.scheduled_at:%H:%M} · {v.contact.name}", "subtitle": f"{v.property.title} with {v.user.name}",
                  "link": "/visits"} for v in rows[:8]],
        source=f"Site visits between {start:%d %b %H:%M} and {end:%d %b %H:%M}",
    )


def pending_brokerage(ctx: ToolContext, e: Entities) -> ToolResult:
    deals = [d for d in ctx.db.scalars(select(Deal).where(Deal.stage.in_(list(finance.EARNING_STAGES)))).unique()]
    rows = [(d, finance.money(d)) for d in deals]
    owed = sorted([(d, m) for d, m in rows if m["pending"] > 0], key=lambda pair: -pair[1]["pending"])
    return ToolResult(
        facts={"total": sum(m["pending"] for _, m in owed), "count": len(owed), "received": sum(m["received"] for _, m in rows)},
        records=[{"title": d.property.title, "subtitle": f"{d.code} · {d.buyer.name}", "value": m["pending"],
                  "link": f"/deals/{d.id}"} for d, m in owed[:8]],
        source="Brokerage expected on token, booked and closed deals minus payments received",
    )


def compare_months(ctx: ToolContext, e: Entities) -> ToolResult:
    def snapshot(period: str) -> dict:
        start, end, _ = period_range(period)
        deals = list(ctx.db.scalars(_scoped(ctx, select(Deal).where(
            Deal.stage == "closed", Deal.closed_at >= start, Deal.closed_at < end), Deal.user_id)).unique())
        buyers = ctx.db.scalars(_scoped(ctx, select(Contact.id).where(
            Contact.is_buyer, Contact.created_at >= start, Contact.created_at < end), Contact.assigned_to_id)).all()
        return {"deals": len(deals), "value": sum(finance.deal_value(d) for d in deals),
                "brokerage": sum(finance.money(d)["expected"] for d in deals), "buyers": len(buyers)}

    current, previous = snapshot("this_month"), snapshot("last_month")
    return ToolResult(
        facts={"current": current, "previous": previous},
        chart={"type": "compare", "data": [
            {"label": key, "current": current[key], "previous": previous[key]} for key in ("deals", "buyers")
        ]},
        source="Closed deals and new buyers, this month to date against all of last month",
    )


def match_buyers(ctx: ToolContext, e: Entities) -> ToolResult:
    query = select(Property)
    if e.property_code:
        query = query.where(Property.code == e.property_code)
    elif e.localities:
        query = query.where(Property.locality_id.in_([l.id for l in e.localities]))
    prop = ctx.db.scalars(query.order_by(Property.created_at.desc()).limit(1)).first()
    if not prop:
        return ToolResult(facts={}, missing="property")
    scored = engine.for_property(ctx.db, prop)
    if ctx.allowed is not None:
        scored = [s for s in scored if s.requirement.contact.assigned_to_id in ctx.allowed]
    return ToolResult(
        facts={"property": prop.title, "code": prop.code, "count": len(scored),
               "best": scored[0].requirement.contact.name if scored else None},
        records=[{"title": s.requirement.contact.name, "subtitle": f"{s.result.tier.title()} match",
                  "value": s.result.score, "unit": "%", "link": f"/buyers/{s.requirement.contact.id}"} for s in scored[:8]],
        source=f"Matching engine run for {prop.code} against active buyer requirements",
    )


def business_summary(ctx: ToolContext, e: Entities) -> ToolResult:
    ds = dataset.load(ctx.db, dataset.Filters(user_ids=ctx.allowed))
    k = kpis.build(ds)
    return ToolResult(
        facts=k,
        records=[
            {"title": "Available properties", "value": k["available_properties"]},
            {"title": "Active leads", "value": k["active_leads"]},
            {"title": "Hot leads", "value": k["hot_leads"]},
            {"title": "Visits in the next 7 days", "value": k["upcoming_visits"]},
            {"title": "Deals closed this month", "value": k["this_month"]["deals_closed"]},
            {"title": "Pending brokerage", "value": k["pending_commission"], "money": True},
        ],
        source="Live dashboard figures for the last 12 months",
    )


def team_performance(ctx: ToolContext, e: Entities) -> ToolResult:
    ds = dataset.load(ctx.db, dataset.Filters(user_ids=ctx.allowed))
    cards = [c for c in people.scorecards(ds) if c["role"] != "Owner"][:5]
    return ToolResult(
        facts={"top": cards[0]["name"] if cards else None, "deals": cards[0]["deals_closed"] if cards else 0},
        records=[{"title": c["name"], "subtitle": f"{c['deals_closed']} deals · {c['visits_done']} visits", "value": c["score"],
                  "unit": "pts", "link": "/team"} for c in cards],
        source="Scorecards from deals, visits, follow ups and records added in the last 12 months",
        chart={"type": "bar", "data": [{"label": c["name"].split()[0], "value": c["score"]} for c in cards]},
    )


READ_TOOLS = {
    "property_search": (property_search, "properties.view"),
    "demand_by_area": (demand_by_area, "reports.view"),
    "deals_summary": (deals_summary, "reports.view"),
    "pending_followups": (pending_followups, None),
    "visits": (visits, None),
    "pending_brokerage": (pending_brokerage, "finance.view"),
    "compare_months": (compare_months, "reports.view"),
    "match_buyers": (match_buyers, None),
    "business_summary": (business_summary, "reports.view"),
    "team_performance": (team_performance, "team.view"),
}
