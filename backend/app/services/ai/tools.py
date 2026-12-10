"""Everything Vaastu AI can do, as OpenAI function tools.

Each tool runs a fixed, permission checked query and returns two things:
  data   - compact JSON the model reads to write its answer
  blocks - visuals (cards, charts, tables, drafts) streamed straight to the screen

Nothing is changed without the user pressing Confirm: write tools only store a proposal.
"""

import json
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.assistant import AssistantAction
from app.models.contact import Contact, Requirement
from app.models.pipeline import FollowUp
from app.models.property import Property
from app.models.user import User
from app.models.visit import SiteVisit
from app.services import properties as props_svc
from app.services import settings_store
from app.services.analytics import dataset, geography, kpis, market, money, people, trends
from app.services.assistant import tools as legacy
from app.services.assistant.context import ToolContext
from app.services.assistant.entities import Entities
from app.services.matching import engine
from app.services.ai import resolve

LIVE = ["available", "on_hold", "negotiation"]
PERIODS = ["today", "tomorrow", "this_week", "this_month", "last_month"]


@dataclass
class Out:
    data: dict | list
    blocks: list[dict] = field(default_factory=list)


class Denied(Exception):
    pass


def _need(ctx: ToolContext, permission: str | None) -> None:
    if permission and not ctx.user.can(permission):
        raise Denied(permission)


def _scoped(ctx: ToolContext, query, column):
    return query if ctx.allowed is None else query.where(column.in_(ctx.allowed))


# ---------- presenters ----------

def card(p: Property) -> dict:
    return {
        "id": p.id, "code": p.code, "title": p.title, "category": p.category.name if p.category else "",
        "locality": p.locality.name if p.locality else "", "zone": p.locality.zone if p.locality else "",
        "transaction": p.transaction, "price": p.effective_price, "bhk": p.bhk, "area": p.area,
        "area_unit": "sq ft", "status": p.status, "furnishing": p.furnishing, "society": p.society,
        "image": (p.images or [None])[0], "link": f"/properties/{p.id}",
    }


def person(c: Contact) -> dict:
    roles = [r for r, on in (("buyer", c.is_buyer), ("seller", c.is_seller), ("partner", c.is_partner)) if on]
    return {
        "id": c.id, "code": c.code, "name": c.name, "phone": c.phone, "roles": roles, "priority": c.priority,
        "status": c.status, "source": c.source, "assigned_to": c.assigned_to.name if c.assigned_to else None,
        "link": f"/{'buyers' if c.is_buyer else 'sellers' if c.is_seller else 'contacts'}/{c.id}",
    }


def _ds(ctx: ToolContext, months: int | None = None) -> dataset.Dataset:
    return dataset.load(ctx.db, dataset.Filters(user_ids=ctx.allowed))


def _legacy(ctx: ToolContext, fn, title: str, **entities) -> Out:
    result = fn(ctx, Entities(**entities))
    blocks: list[dict] = []
    if result.chart:
        if result.chart["type"] == "compare":
            blocks.append({"type": "chart", "kind": "bar", "title": title, "unit": "number",
                           "data": [{"label": d["label"].title(), "current": d["current"], "previous": d["previous"]} for d in result.chart["data"]],
                           "series": [{"key": "current", "label": "This month"}, {"key": "previous", "label": "Last month"}]})
        else:
            blocks.append({"type": "chart", "kind": "bar", "title": title, "unit": "number",
                           "data": result.chart["data"], "series": [{"key": "value", "label": title}]})
    if result.records:
        blocks.append({"type": "records", "title": title, "items": result.records, "source": result.source})
    if result.missing:
        return Out({"error": f"Could not find the {result.missing}. Ask the user which one they mean."})
    return Out({"facts": result.facts, "records": result.records[:10], "source": result.source}, blocks)


# ---------- read tools ----------

def search_properties(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "properties.view")
    query = select(Property)
    statuses = a.get("statuses") or LIVE
    query = query.where(Property.status.in_(statuses))
    locs = resolve.localities(ctx.db, a.get("localities")) + resolve.zone_localities(ctx.db, a.get("zone"))
    unknown = [n for n in a.get("localities") or [] if not resolve.localities(ctx.db, [n])]
    if locs:
        query = query.where(Property.locality_id.in_([l.id for l in locs]))
    if cat := resolve.category(ctx.db, a.get("category")):
        query = query.where(Property.category_id == cat.id)
    transaction = a.get("transaction")
    if transaction in ("sale", "rent", "lease"):
        query = query.where(Property.transaction == transaction)
    price = Property.rent if transaction in ("rent", "lease") else Property.asking_price
    if a.get("price_min"):
        query = query.where(price >= a["price_min"])
    if a.get("price_max"):
        query = query.where(price <= a["price_max"])
    if a.get("bhk_min"):
        query = query.where(Property.bhk >= a["bhk_min"])
    if a.get("bhk_max"):
        query = query.where(Property.bhk <= a["bhk_max"])
    if a.get("area_min"):
        query = query.where(func.coalesce(Property.carpet_area, Property.builtup_area, Property.plot_area) >= a["area_min"])
    if a.get("furnishing"):
        query = query.where(Property.furnishing == a["furnishing"])
    if text := (a.get("text") or "").strip():
        like = f"%{text}%"
        query = query.where(or_(Property.title.ilike(like), Property.society.ilike(like), Property.code.ilike(like), Property.description.ilike(like)))
    sort = {"price_asc": price.asc(), "price_desc": price.desc(), "area_desc": Property.carpet_area.desc()}.get(a.get("sort") or "", Property.created_at.desc())
    rows = list(ctx.db.scalars(query.order_by(sort)).unique())
    limit = min(int(a.get("limit") or 8), 24)
    cards = [card(p) for p in rows[:limit]]
    prices = [p.effective_price for p in rows if p.effective_price]
    summary = {"total": len(rows), "shown": len(cards), "min_price": min(prices) if prices else None,
               "max_price": max(prices) if prices else None, "avg_price": round(sum(prices) / len(prices)) if prices else None,
               "unknown_localities": unknown}
    filters = {k: v for k, v in a.items() if v not in (None, "", [], 0) and k != "limit"}
    blocks = [{"type": "properties", "title": a.get("title") or "Matching properties", "total": len(rows), "items": cards, "filters": filters}] if cards else []
    return Out({"summary": summary, "properties": [{k: c[k] for k in ("code", "title", "locality", "price", "bhk", "area", "status", "transaction")} for c in cards]}, blocks)


def get_property(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "properties.view")
    prop = resolve.property_(ctx.db, a.get("ref"))
    if not prop:
        return Out({"error": "No property found with that code or name."})
    out = props_svc.present(prop, ctx.user).model_dump(mode="json")
    keep = ["code", "title", "description", "transaction", "bhk", "bathrooms", "carpet_area", "builtup_area", "plot_area", "floor",
            "total_floors", "furnishing", "parking", "lift", "amenities", "age_years", "construction", "facing", "asking_price",
            "rent", "deposit", "maintenance", "society", "status", "seller_hidden", "expected_price", "floor_price"]
    data = {k: out.get(k) for k in keep if out.get(k) not in (None, "", [])}
    data["category"] = prop.category.name if prop.category else ""
    data["locality"] = prop.locality.name if prop.locality else ""
    if not out.get("seller_hidden") and prop.owner:
        data["seller"] = {"name": prop.owner.name, "phone": prop.owner.phone}
    data["photos"] = len(prop.images or [])
    return Out(data, [{"type": "property", "item": card(prop) | {"images": (prop.images or [])[:6], "facts": data}}])


def search_people(ctx: ToolContext, a: dict) -> Out:
    query = _scoped(ctx, select(Contact), Contact.assigned_to_id)
    role = a.get("role")
    if role == "buyer":
        query = query.where(Contact.is_buyer)
    elif role == "seller":
        query = query.where(Contact.is_seller)
    elif role == "partner":
        query = query.where(Contact.is_partner)
    if a.get("priority"):
        query = query.where(Contact.priority == a["priority"])
    if a.get("status"):
        query = query.where(Contact.status == a["status"])
    if text := (a.get("text") or "").strip():
        like = f"%{text}%"
        digits = "".join(ch for ch in text if ch.isdigit())
        query = query.where(or_(Contact.name.ilike(like), Contact.code.ilike(like), *([Contact.phone.like(f"%{digits}%")] if len(digits) >= 4 else [])))
    if a.get("added_days"):
        query = query.where(Contact.created_at >= now() - timedelta(days=int(a["added_days"])))
    rows = list(ctx.db.scalars(query.order_by(Contact.updated_at.desc())).unique())
    limit = min(int(a.get("limit") or 10), 30)
    items = [person(c) for c in rows[:limit]]
    blocks = [{"type": "people", "title": a.get("title") or "People", "total": len(rows), "items": items}] if items else []
    return Out({"total": len(rows), "people": [{k: i[k] for k in ("code", "name", "roles", "priority", "status", "assigned_to")} for i in items]}, blocks)


def _requirement_text(ctx: ToolContext, r: Requirement) -> dict:
    from app.models.location import Locality
    names = [l.name for l in ctx.db.scalars(select(Locality).where(Locality.id.in_(r.locality_ids or [])))] if r.locality_ids else []
    return {"id": r.id, "transaction": r.transaction, "budget_min": r.budget_min, "budget_max": r.budget_max, "bhk_min": r.bhk_min,
            "bhk_max": r.bhk_max, "localities": names, "furnishing": r.furnishing, "timeline": r.timeline, "notes": r.notes, "active": r.is_active}


def get_person(ctx: ToolContext, a: dict) -> Out:
    c = resolve.contact(ctx.db, a.get("ref"), ctx.allowed)
    if not c:
        return Out({"error": "No one by that name, phone or code among the people you can see."})
    data = person(c) | {"notes": c.notes[:500], "email": c.email, "created": c.created_at.date().isoformat()}
    data["requirements"] = [_requirement_text(ctx, r) for r in c.requirements if r.is_active]
    upcoming = ctx.db.scalars(select(FollowUp).where(FollowUp.contact_id == c.id, FollowUp.status == "pending").order_by(FollowUp.due_at).limit(5)).all()
    data["pending_followups"] = [{"due": f.due_at.isoformat(timespec="minutes"), "channel": f.channel, "note": f.note} for f in upcoming]
    visits = ctx.db.scalars(select(SiteVisit).where(SiteVisit.contact_id == c.id).order_by(SiteVisit.scheduled_at.desc()).limit(5)).unique().all()
    data["recent_visits"] = [{"when": v.scheduled_at.isoformat(timespec="minutes"), "property": v.property.title, "status": v.status} for v in visits]
    return Out(data, [{"type": "people", "title": c.name, "total": 1, "items": [person(c)]}])


def match_buyers_for_property(ctx: ToolContext, a: dict) -> Out:
    prop = resolve.property_(ctx.db, a.get("property"))
    if not prop:
        return Out({"error": "Which property? Give its code like PR-0001 or its title."})
    scored = engine.for_property(ctx.db, prop)
    if ctx.allowed is not None:
        scored = [s for s in scored if s.requirement.contact.assigned_to_id in ctx.allowed]
    ctx.db.commit()
    items = [{"title": s.requirement.contact.name, "subtitle": f"{(s.result.tier or '').title()} match",
              "value": s.result.score, "unit": "%", "link": f"/buyers/{s.requirement.contact.id}"} for s in scored[:10]]
    blocks = [{"type": "records", "title": f"Best buyers for {prop.code}", "items": items, "source": "Matching engine, active buyer requirements"}] if items else []
    if items:
        blocks.insert(0, {"type": "chart", "kind": "bar", "title": "Match score", "unit": "percent",
                          "data": [{"label": i["title"].split()[0], "value": i["value"]} for i in items[:8]], "series": [{"key": "value", "label": "Score"}]})
    return Out({"property": card(prop) | {"image": None}, "matches": [{"buyer": s.requirement.contact.name, "code": s.requirement.contact.code,
                "score": s.result.score, "tier": s.result.tier} for s in scored[:10]], "total": len(scored)}, blocks)


def match_properties_for_buyer(ctx: ToolContext, a: dict) -> Out:
    c = resolve.contact(ctx.db, a.get("buyer"), ctx.allowed)
    if not c:
        return Out({"error": "Could not find that buyer."})
    reqs = [r for r in c.requirements if r.is_active]
    if not reqs:
        return Out({"error": f"{c.name} has no active requirement yet. Offer to add one."})
    scored = []
    for r in reqs:
        scored += engine.for_requirement(ctx.db, r)
    ctx.db.commit()
    scored.sort(key=lambda s: -s.result.score)
    seen, cards = set(), []
    for s in scored:
        if s.property.id in seen:
            continue
        seen.add(s.property.id)
        cards.append(card(s.property) | {"score": s.result.score, "tier": s.result.tier})
    cards = cards[:12]
    blocks = [{"type": "properties", "title": f"Best properties for {c.name}", "total": len(seen), "items": cards}] if cards else []
    return Out({"buyer": c.name, "requirements": [_requirement_text(ctx, r) for r in reqs],
                "matches": [{k: x[k] for k in ("code", "title", "locality", "price", "score", "tier")} for x in cards]}, blocks)


def business_overview(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "reports.view")
    k = kpis.build(_ds(ctx))
    month = k.get("this_month", {})
    items = [
        {"label": "Live properties", "value": k.get("available_properties"), "unit": "number"},
        {"label": "Active leads", "value": k.get("active_leads"), "unit": "number"},
        {"label": "Hot leads", "value": k.get("hot_leads"), "unit": "number"},
        {"label": "Visits next 7 days", "value": k.get("upcoming_visits"), "unit": "number"},
        {"label": "Deals closed this month", "value": month.get("deals_closed"), "unit": "number"},
        {"label": "Pending brokerage", "value": k.get("pending_commission"), "unit": "money"},
    ]
    return Out(k, [{"type": "stats", "title": "Business at a glance", "items": items}])


def monthly_trends(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "reports.view")
    rows = trends.build(_ds(ctx))
    metrics = [m for m in (a.get("metrics") or ["leads", "visits", "deals"]) if rows and m in rows[0]] or ["leads", "deals"]
    labels = {"properties": "Listings added", "buyers": "New buyers", "leads": "Leads", "visits": "Visits done", "deals": "Deals closed",
              "brokerage": "Brokerage", "volume": "Deal value", "received": "Brokerage received"}
    unit = "money" if all(m in ("brokerage", "volume", "received") for m in metrics) else "number"
    data = [{"label": r["month"], **{m: r[m] for m in metrics}} for r in rows]
    return Out({"months": data}, [{"type": "chart", "kind": a.get("kind") or "area", "title": a.get("title") or "Monthly trend", "unit": unit,
                                   "data": data, "series": [{"key": m, "label": labels.get(m, m)} for m in metrics]}])


def locality_market(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "reports.view")
    rows = geography.localities(_ds(ctx))
    metric = a.get("metric") or "supply"
    rows = [r for r in rows if r.get(metric)]
    rows.sort(key=lambda r: -(r.get(metric) or 0))
    rows = rows[: int(a.get("limit") or 10)]
    labels = {"supply": "Live listings", "demand": "Buyer demand", "deals": "Deals", "visits": "Visits", "median_price": "Median price",
              "price_per_sqft": "Price per sq ft", "gap": "Demand minus supply"}
    unit = "money" if metric in ("median_price", "price_per_sqft") else "number"
    clean = [{k: v for k, v in r.items() if not k.startswith("_") and k not in ("lat", "lng", "id")} for r in rows]
    return Out({"localities": clean}, [{"type": "chart", "kind": "bar", "title": a.get("title") or f"{labels.get(metric, metric)} by locality", "unit": unit,
                                        "data": [{"label": r["name"], "value": r.get(metric) or 0} for r in rows], "series": [{"key": "value", "label": labels.get(metric, metric)}]}])


def inventory_mix(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "reports.view")
    ds = _ds(ctx)
    by = a.get("by") or "category"
    title = a.get("title")
    if by == "funnel":
        rows = market.funnel(ds)
        data = [{"label": r["stage"].title(), "value": r["count"]} for r in rows]
        block = {"type": "chart", "kind": "funnel", "title": title or "Lead funnel", "unit": "number", "data": data, "series": [{"key": "value", "label": "Leads"}]}
    elif by == "lead_source":
        rows = market.sources(ds)
        data = [{"label": r["source"].replace("_", " ").title(), "value": r["leads"]} for r in rows]
        block = {"type": "chart", "kind": "donut", "title": title or "Leads by source", "unit": "number", "data": data, "series": [{"key": "value", "label": "Leads"}]}
    else:
        fn, key = {"category": (market.categories, "category"), "configuration": (market.configurations, "bhk"), "budget": (market.budgets, "band")}.get(by, (market.categories, "category"))
        rows = fn(ds)
        data = [{"label": r[key], "supply": r["supply"], "demand": r["demand"]} for r in rows]
        block = {"type": "chart", "kind": "bar", "title": title or f"Supply vs demand by {by}", "unit": "number", "data": data,
                 "series": [{"key": "supply", "label": "Live listings"}, {"key": "demand", "label": "Buyer demand"}]}
    return Out({"rows": rows}, [block] if data else [])


def finance_summary(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "finance.view")
    s = money.summary(_ds(ctx))
    flat = {k: v for k, v in s.items() if isinstance(v, (int, float))}
    items = [{"label": k.replace("_", " ").capitalize(), "value": v, "unit": "money"} for k, v in list(flat.items())[:6]]
    return Out(s, [{"type": "stats", "title": "Brokerage and payments", "items": items}] if items else [])


def deals_summary(ctx, a):
    _need(ctx, "reports.view")
    return _legacy(ctx, legacy.deals_summary, "Closed deals", period=a.get("period"))


def pending_followups(ctx, a):
    return _legacy(ctx, legacy.pending_followups, "Overdue follow ups")


def visits_schedule(ctx, a):
    return _legacy(ctx, legacy.visits, "Site visits", period=a.get("period"))


def pending_brokerage(ctx, a):
    _need(ctx, "finance.view")
    return _legacy(ctx, legacy.pending_brokerage, "Brokerage still to collect")


def compare_months(ctx, a):
    _need(ctx, "reports.view")
    return _legacy(ctx, legacy.compare_months, "This month vs last month")


def demand_by_area(ctx, a):
    _need(ctx, "reports.view")
    return _legacy(ctx, legacy.demand_by_area, "Buyer demand by area")


def team_performance(ctx, a):
    _need(ctx, "team.view")
    cards = [c for c in people.scorecards(_ds(ctx)) if c["role"] != "Owner"][: int(a.get("limit") or 8)]
    data = [{"label": c["name"].split()[0], "deals": c["deals_closed"], "visits": c["visits_done"], "score": c["score"]} for c in cards]
    return Out({"team": cards}, [{"type": "chart", "kind": "bar", "title": "Team scorecard", "unit": "number", "data": data,
                                  "series": [{"key": "score", "label": "Score"}, {"key": "deals", "label": "Deals"}, {"key": "visits", "label": "Visits"}]}] if data else [])


# ---------- presentation tools ----------

def show_chart(ctx, a):
    data = a.get("data") or []
    series = a.get("series") or [{"key": "value", "label": a.get("title") or "Value"}]
    rows = [{"label": d.get("label", ""), **{s["key"]: (d.get("values") or {}).get(s["key"], d.get("value", 0) if s["key"] == "value" else 0) for s in series}} for d in data]
    return Out({"shown": True}, [{"type": "chart", "kind": a.get("kind") or "bar", "title": a.get("title") or "", "unit": a.get("unit") or "number",
                                  "data": rows, "series": series, "caption": a.get("caption") or ""}])


def show_stats(ctx, a):
    return Out({"shown": True}, [{"type": "stats", "title": a.get("title") or "", "items": a.get("items") or []}])


def show_table(ctx, a):
    return Out({"shown": True}, [{"type": "table", "title": a.get("title") or "", "columns": a.get("columns") or [], "rows": a.get("rows") or []}])


# ---------- proposals (run only after Confirm) ----------

def _propose(ctx: ToolContext, intent: str, summary: str, params: dict, extra: dict | None = None) -> Out:
    action = AssistantAction(user_id=ctx.user.id, intent=intent, summary=summary[:300], params=params)
    ctx.db.add(action)
    ctx.db.flush()
    block = {"type": "action", "id": action.id, "intent": intent, "summary": summary, "status": "pending", **(extra or {})}
    return Out({"proposed": summary, "note": "Waiting for the user to press Confirm. Do not say it is done."}, [block])


def propose_followup(ctx: ToolContext, a: dict) -> Out:
    c = resolve.contact(ctx.db, a.get("person"), ctx.allowed)
    if not c:
        return Out({"error": "Could not find that person. Ask for their name or phone."})
    try:
        when = datetime.fromisoformat(a["due_at"]).replace(tzinfo=None)
    except (KeyError, ValueError):
        when = (now() + timedelta(days=1)).replace(hour=11, minute=0, second=0, microsecond=0)
    if when < now():
        return Out({"error": "That time is in the past. Ask for a future time."})
    channel = a.get("channel") if a.get("channel") in ("call", "whatsapp", "visit", "email", "meeting") else "call"
    summary = f"{channel.title()} follow up with {c.name} on {when:%d %b, %I:%M %p}"
    return _propose(ctx, "create_reminder", summary, {"contact_id": c.id, "due_at": when.isoformat(), "channel": channel, "note": (a.get("note") or "")[:200]})


def propose_whatsapp(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "whatsapp.use")
    c = resolve.contact(ctx.db, a.get("person"), ctx.allowed)
    if not c:
        return Out({"error": "Could not find that person."})
    body = (a.get("message") or "").strip()[:1500]
    if not body:
        return Out({"error": "Write the message text first."})
    return _propose(ctx, "draft_whatsapp", f"Send WhatsApp to {c.name}", {"contact_id": c.id, "body": body}, {"draft": body})


def propose_buyer(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "contacts.edit")
    phone = "".join(ch for ch in a.get("phone") or "" if ch.isdigit())[-10:]
    if len(phone) != 10 or phone[0] not in "6789":
        return Out({"error": "A valid 10 digit Indian mobile number is needed to add a buyer. Ask for it."})
    if not (a.get("name") or "").strip():
        return Out({"error": "Ask for the buyer's name."})
    locs = resolve.localities(ctx.db, a.get("localities"))
    cat = resolve.category(ctx.db, a.get("category"))
    req = {"transaction": a.get("transaction") or "sale", "budget_min": a.get("budget_min"), "budget_max": a.get("budget_max"),
           "bhk_min": a.get("bhk_min"), "bhk_max": a.get("bhk_max"), "locality_ids": [l.id for l in locs],
           "category_id": cat.id if cat else None, "notes": a.get("requirement_notes") or ""}
    params = {"name": a["name"].strip(), "phone": phone, "priority": a.get("priority") or "warm", "source": a.get("source") or "walk_in",
              "notes": a.get("notes") or "", "requirement": {k: v for k, v in req.items() if v not in (None, "", [])}}
    bits = [f"{params['name']} ({phone})"]
    if a.get("budget_max"):
        bits.append(f"budget up to ₹{a['budget_max']:,.0f}")
    if locs:
        bits.append("in " + ", ".join(l.name for l in locs))
    return _propose(ctx, "create_buyer", "Add buyer " + ", ".join(bits), params,
                    {"details": {"Name": params["name"], "Phone": phone, "Looking for": a.get("category") or "Any type",
                                 "Budget": a.get("budget_max"), "Areas": ", ".join(l.name for l in locs) or "Any"}})


def draft_listing(ctx: ToolContext, a: dict) -> Out:
    _need(ctx, "properties.edit")
    draft, missing = listing_fields(ctx.db, a)
    return Out({"draft_ready": True, "missing": missing, "note": "Shown as a card with an 'Open in form' button. The user reviews, adds photos and saves."},
               [{"type": "listing_draft", "draft": draft, "missing": missing}])


def listing_fields(db: Session, a: dict) -> tuple[dict, list[str]]:
    """Maps free form listing facts to the property form's draft fields."""
    loc = (resolve.localities(db, [a["locality"]]) or [None])[0] if a.get("locality") else None
    cat = resolve.category(db, a.get("category"))
    draft: dict = {}
    for key in ("title", "description", "transaction", "bhk", "bathrooms", "carpet_area", "builtup_area", "plot_area", "floor", "total_floors",
                "furnishing", "parking", "age_years", "construction", "facing", "asking_price", "rent", "deposit", "maintenance", "society", "amenities", "lift"):
        if a.get(key) not in (None, "", []):
            draft[key] = a[key]
    if loc:
        draft["locality_id"] = loc.id
        draft["locality_name"] = loc.name
    if cat:
        draft["category_id"] = cat.id
        draft["category_name"] = cat.name
    missing = []
    if not cat:
        missing.append("property type")
    if not loc:
        missing.append("locality")
    if not (draft.get("asking_price") or draft.get("rent")):
        missing.append("price")
    return draft, missing


def ask_user(ctx: ToolContext, a: dict) -> Out:
    questions = [q for q in a.get("questions") or [] if q.get("label")][:6]
    if not questions:
        return Out({"error": "Give at least one question."})
    for i, q in enumerate(questions):
        q.setdefault("id", f"q{i}")
        q["kind"] = q.get("kind") if q.get("kind") in ("single", "multi", "number", "text") else ("single" if q.get("options") else "text")
    block = {"type": "questions", "intro": a.get("intro") or "", "questions": questions,
             "allow_skip": bool(a.get("allow_skip", True)), "skip_label": a.get("skip_label") or "Create listing now",
             "submit_label": a.get("submit_label") or "Add these details"}
    return Out({"asked": True, "note": "The card is on screen. Stop now and wait for the user's answer."}, [block])


# ---------- registry ----------

def _fn(name: str, description: str, properties: dict, required: list[str] | None = None) -> dict:
    return {"type": "function", "function": {"name": name, "description": description,
            "parameters": {"type": "object", "properties": properties, "required": required or []}}}


S, N, I, B = {"type": "string"}, {"type": "number"}, {"type": "integer"}, {"type": "boolean"}
STRS = {"type": "array", "items": S}
PERIOD = {"type": "string", "enum": PERIODS}

SPECS = [
    _fn("search_properties", "Search the company's property inventory. Shows property cards automatically. Prices in rupees.", {
        "text": S | {"description": "Free text: society, title or code"}, "localities": STRS, "zone": S,
        "category": S | {"description": "Type such as flat, villa, plot, shop, office, agriculture land"},
        "transaction": {"type": "string", "enum": ["sale", "rent", "lease"]}, "price_min": N, "price_max": N,
        "bhk_min": I, "bhk_max": I, "area_min": N, "furnishing": {"type": "string", "enum": ["unfurnished", "semi_furnished", "furnished"]},
        "statuses": STRS | {"description": "Defaults to live stock: available, on_hold, negotiation. Others: sold, rented, inactive"},
        "sort": {"type": "string", "enum": ["newest", "price_asc", "price_desc", "area_desc"]}, "limit": I, "title": S | {"description": "Heading for the cards"}}),
    _fn("get_property", "Full details of one property by code (PR-0012) or title.", {"ref": S}, ["ref"]),
    _fn("search_people", "Find buyers, sellers or partners. Shows contact cards automatically.", {
        "text": S | {"description": "Name, phone or code"}, "role": {"type": "string", "enum": ["buyer", "seller", "partner"]},
        "priority": {"type": "string", "enum": ["hot", "warm", "cold"]}, "status": S, "added_days": I | {"description": "Only people added in the last N days"},
        "limit": I, "title": S}),
    _fn("get_person", "One person's profile: requirements, pending follow ups, recent visits.", {"ref": S | {"description": "Name, phone or code"}}, ["ref"]),
    _fn("match_buyers_for_property", "Rank the buyers who fit a property. Shows a score chart and list.", {"property": S | {"description": "Code or title"}}, ["property"]),
    _fn("match_properties_for_buyer", "Rank the properties that fit a buyer's requirement. Shows property cards.", {"buyer": S}, ["buyer"]),
    _fn("business_overview", "Headline numbers for the business. Shows KPI tiles.", {}),
    _fn("monthly_trends", "Month by month numbers for the last 12 months. Shows a chart.", {
        "metrics": {"type": "array", "items": {"type": "string", "enum": ["properties", "buyers", "leads", "visits", "deals", "brokerage", "volume", "received"]}},
        "kind": {"type": "string", "enum": ["line", "area", "bar"]}, "title": S}),
    _fn("locality_market", "Rank localities by listings, buyer demand, deals, visits or price. Shows a chart.", {
        "metric": {"type": "string", "enum": ["supply", "demand", "deals", "visits", "median_price", "price_per_sqft", "gap"]}, "limit": I, "title": S}),
    _fn("inventory_mix", "Breakdown by property type, configuration, budget band, lead source, or the sales funnel. Shows a chart.", {
        "by": {"type": "string", "enum": ["category", "configuration", "budget", "lead_source", "funnel"]}, "title": S}),
    _fn("finance_summary", "Brokerage earned, received and pending. Shows tiles.", {}),
    _fn("deals_summary", "Closed deals in a period, with value and brokerage.", {"period": PERIOD}),
    _fn("pending_followups", "Overdue follow ups, grouped by team member. Shows a chart.", {}),
    _fn("visits_schedule", "Site visits in a period.", {"period": PERIOD}),
    _fn("pending_brokerage", "Brokerage still to be collected, by deal.", {}),
    _fn("compare_months", "This month against last month: deals and new buyers. Shows a chart.", {}),
    _fn("demand_by_area", "Which areas buyers want most. Shows a chart.", {}),
    _fn("team_performance", "Team scorecard: deals, visits, score. Shows a chart.", {"limit": I}),
    _fn("show_chart", "Draw a chart from numbers you already have. Use for comparisons the other tools did not chart.", {
        "kind": {"type": "string", "enum": ["bar", "line", "area", "pie", "donut", "funnel"]}, "title": S, "caption": S,
        "unit": {"type": "string", "enum": ["number", "money", "percent"]},
        "series": {"type": "array", "items": {"type": "object", "properties": {"key": S, "label": S}, "required": ["key", "label"]}},
        "data": {"type": "array", "items": {"type": "object", "properties": {"label": S, "value": N, "values": {"type": "object", "description": "Series key to number, for multi series"}}, "required": ["label"]}},
    }, ["kind", "title", "data"]),
    _fn("show_stats", "Show a row of KPI tiles.", {"title": S, "items": {"type": "array", "items": {"type": "object", "properties": {
        "label": S, "value": N, "unit": {"type": "string", "enum": ["number", "money", "percent", "sqft"]}, "delta": N | {"description": "Percent change, optional"}, "hint": S},
        "required": ["label", "value"]}}}, ["items"]),
    _fn("show_table", "Show a compact table.", {"title": S, "columns": STRS, "rows": {"type": "array", "items": {"type": "array", "items": {"type": ["string", "number", "null"]}}}}, ["columns", "rows"]),
    _fn("propose_followup", "Propose a follow up reminder. The user must confirm before it is saved.", {
        "person": S, "due_at": S | {"description": "ISO local datetime, e.g. 2026-12-11T11:00"},
        "channel": {"type": "string", "enum": ["call", "whatsapp", "visit", "email", "meeting"]}, "note": S}, ["person", "due_at"]),
    _fn("propose_whatsapp", "Draft a WhatsApp message to a person. Sent only after the user confirms.", {"person": S, "message": S}, ["person", "message"]),
    _fn("propose_buyer", "Propose adding a new buyer with their requirement. Saved only after the user confirms.", {
        "name": S, "phone": S, "priority": {"type": "string", "enum": ["hot", "warm", "cold"]}, "source": S, "notes": S,
        "transaction": {"type": "string", "enum": ["sale", "rent", "lease"]}, "category": S, "localities": STRS,
        "budget_min": N, "budget_max": N, "bhk_min": I, "bhk_max": I, "requirement_notes": S}, ["name", "phone"]),
    _fn("ask_user", "Ask the user short questions as tappable cards instead of plain text. Use it to collect missing details (listing facts, buyer needs, which person or property they mean). Up to 6 questions, each with ready options where possible. After calling it, stop and wait.", {
        "intro": S | {"description": "One short line above the card, in the user's language"},
        "questions": {"type": "array", "items": {"type": "object", "properties": {
            "id": S | {"description": "Field name, e.g. bhk, locality, carpet_area, furnishing"},
            "label": S, "kind": {"type": "string", "enum": ["single", "multi", "number", "text"]},
            "options": STRS, "unit": S | {"description": "e.g. sq ft, ₹, floors"}, "placeholder": S},
            "required": ["label", "kind"]}},
        "allow_skip": B | {"description": "Show the 'Create listing now' button. True for listing details."},
        "skip_label": S, "submit_label": S}, ["questions"]),
    _fn("draft_listing", "Prepare a new property listing from what the user described. Opens a prefilled form for review; nothing is saved yet. Write an appealing title and description. Every text field must be in English, even if the user spoke Hindi or Gujarati.", {
        "title": S, "description": S, "category": S, "transaction": {"type": "string", "enum": ["sale", "rent", "lease"]}, "locality": S, "society": S,
        "bhk": I, "bathrooms": I, "carpet_area": N, "builtup_area": N, "plot_area": N, "floor": I, "total_floors": I,
        "furnishing": {"type": "string", "enum": ["unfurnished", "semi_furnished", "furnished"]}, "parking": I, "lift": B, "age_years": I,
        "construction": {"type": "string", "enum": ["ready", "under_construction"]}, "facing": S, "asking_price": N, "rent": N, "deposit": N,
        "maintenance": N, "amenities": STRS}, ["title", "description"]),
]

HANDLERS = {
    "search_properties": search_properties, "get_property": get_property, "search_people": search_people, "get_person": get_person,
    "match_buyers_for_property": match_buyers_for_property, "match_properties_for_buyer": match_properties_for_buyer,
    "business_overview": business_overview, "monthly_trends": monthly_trends, "locality_market": locality_market,
    "inventory_mix": inventory_mix, "finance_summary": finance_summary, "deals_summary": deals_summary,
    "pending_followups": pending_followups, "visits_schedule": visits_schedule, "pending_brokerage": pending_brokerage,
    "compare_months": compare_months, "demand_by_area": demand_by_area, "team_performance": team_performance,
    "show_chart": show_chart, "show_stats": show_stats, "show_table": show_table,
    "ask_user": ask_user, "propose_followup": propose_followup, "propose_whatsapp": propose_whatsapp, "propose_buyer": propose_buyer, "draft_listing": draft_listing,
}

LABELS = {
    "search_properties": "Searching properties", "get_property": "Opening the listing", "search_people": "Looking up people",
    "get_person": "Reading the profile", "match_buyers_for_property": "Running the matching engine", "match_properties_for_buyer": "Running the matching engine",
    "business_overview": "Reading the dashboard", "monthly_trends": "Crunching monthly trends", "locality_market": "Comparing localities",
    "inventory_mix": "Breaking down the numbers", "finance_summary": "Checking the books", "deals_summary": "Counting deals",
    "pending_followups": "Checking follow ups", "visits_schedule": "Checking the visit calendar", "pending_brokerage": "Checking brokerage",
    "compare_months": "Comparing months", "demand_by_area": "Mapping buyer demand", "team_performance": "Scoring the team",
    "show_chart": "Drawing a chart", "show_stats": "Building tiles", "show_table": "Building a table",
    "propose_followup": "Preparing a reminder", "propose_whatsapp": "Drafting a message", "propose_buyer": "Preparing the buyer",
    "draft_listing": "Drafting the listing", "ask_user": "Preparing questions",
}


def run(ctx: ToolContext, name: str, raw_args: str) -> Out:
    handler = HANDLERS.get(name)
    if not handler:
        return Out({"error": f"Unknown tool {name}"})
    try:
        args = json.loads(raw_args or "{}")
    except ValueError:
        return Out({"error": "Arguments were not valid JSON"})
    try:
        return handler(ctx, args)
    except Denied:
        return Out({"error": "This user's role does not allow that. Tell them politely."})
    except Exception as error:  # a tool failure should never kill the conversation
        ctx.db.rollback()
        return Out({"error": f"The tool failed: {str(error)[:200]}"})
