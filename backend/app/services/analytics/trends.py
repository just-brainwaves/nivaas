from collections import Counter, defaultdict

from app.core.clock import month_key, shift_months
from app.services import finance
from app.services.analytics.dataset import Dataset


def _months(ds: Dataset) -> list[str]:
    keys, cursor = [], ds.start.replace(day=1)
    while cursor <= ds.end:
        keys.append(month_key(cursor))
        cursor = shift_months(cursor, 1)
    return keys[-24:]


def _count(items, stamp) -> Counter:
    return Counter(month_key(d) for i in items if (d := stamp(i)))


def build(ds: Dataset) -> list[dict]:
    props = _count(ds.properties, lambda p: p.created_at)
    buyers = _count(ds.buyers, lambda c: c.created_at)
    leads = _count(ds.leads, lambda l: l.created_at)
    visits = _count([v for v in ds.visits if v.status == "completed"], lambda v: v.scheduled_at)
    closed = [d for d in ds.deals if d.stage == "closed" and d.closed_at]
    deals = _count(closed, lambda d: d.closed_at)

    brokerage: dict[str, float] = defaultdict(float)
    volume: dict[str, float] = defaultdict(float)
    for deal in closed:
        brokerage[month_key(deal.closed_at)] += finance.money(deal)["expected"]
        volume[month_key(deal.closed_at)] += finance.deal_value(deal)
    received: dict[str, float] = defaultdict(float)
    for payment in ds.payments:
        if payment.kind == "brokerage":
            received[month_key(payment.received_on)] += payment.amount

    return [
        {
            "month": key,
            "properties": props[key],
            "buyers": buyers[key],
            "leads": leads[key],
            "visits": visits[key],
            "deals": deals[key],
            "brokerage": round(brokerage[key], 2),
            "received": round(received[key], 2),
            "volume": round(volume[key], 2),
        }
        for key in _months(ds)
    ]
