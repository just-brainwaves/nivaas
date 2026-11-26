from datetime import timedelta

from app.core.clock import month_start, now, shift_months, today
from app.services import finance
from app.services.analytics.dataset import Dataset

OPEN_STAGES = {"converted", "lost"}
LIVE_DEALS = {"negotiation", "token", "booked"}
LIVE_STOCK = {"available", "on_hold", "negotiation"}


def _delta(current: float, previous: float) -> float | None:
    if not previous:
        return None
    return round((current - previous) / previous * 100, 1)


def _month_counts(items, stamp) -> tuple[int, int]:
    this_month = month_start(today())
    last_month = shift_months(this_month, -1)
    current = sum(1 for i in items if (d := stamp(i)) and d.date() >= this_month)
    previous = sum(1 for i in items if (d := stamp(i)) and last_month <= d.date() < this_month)
    return current, previous


def build(ds: Dataset) -> dict:
    moment = now()
    week_ahead = moment + timedelta(days=7)
    earning = [d for d in ds.deals if d.stage in finance.EARNING_STAGES and ds.in_range(d.closed_at or d.created_at)]
    money = [finance.money(d) for d in earning]

    deals_now, deals_prev = _month_counts([d for d in ds.deals if d.stage == "closed"], lambda d: d.closed_at)
    buyers_now, buyers_prev = _month_counts(ds.buyers, lambda c: c.created_at)
    props_now, props_prev = _month_counts(ds.properties, lambda p: p.created_at)

    closed_in_range = [d for d in ds.deals if d.stage == "closed" and ds.in_range(d.closed_at)]
    leads_in_range = [l for l in ds.leads if ds.in_range(l.created_at)]
    converted = [l for l in leads_in_range if l.stage == "converted"]

    return {
        "total_properties": len(ds.properties),
        "available_properties": sum(1 for p in ds.properties if p.status in LIVE_STOCK),
        "total_buyers": len(ds.buyers),
        "total_sellers": len(ds.sellers),
        "active_leads": sum(1 for l in ds.leads if l.stage not in OPEN_STAGES),
        "hot_leads": sum(1 for l in ds.leads if l.stage not in OPEN_STAGES and l.priority == "hot"),
        "upcoming_visits": sum(1 for v in ds.visits if v.status in ("scheduled", "confirmed") and moment <= v.scheduled_at <= week_ahead),
        "active_negotiations": sum(1 for d in ds.deals if d.stage in LIVE_DEALS),
        "deals_closed": len(closed_in_range),
        "closed_value": round(sum(finance.deal_value(d) for d in closed_in_range), 2),
        "expected_commission": round(sum(m["expected"] for m in money), 2),
        "received_commission": round(sum(m["received"] for m in money), 2),
        "pending_commission": round(sum(m["pending"] for m in money), 2),
        "lead_conversion": round(len(converted) / len(leads_in_range) * 100, 1) if leads_in_range else 0,
        "overdue_followups": sum(1 for f in ds.followups if f.status == "pending" and f.due_at < moment),
        "deltas": {
            "deals_closed": _delta(deals_now, deals_prev),
            "buyers": _delta(buyers_now, buyers_prev),
            "properties": _delta(props_now, props_prev),
        },
        "this_month": {"deals_closed": deals_now, "buyers": buyers_now, "properties": props_now},
    }
