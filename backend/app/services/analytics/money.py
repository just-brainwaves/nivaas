from collections import defaultdict

from app.core.clock import month_key
from app.services import finance
from app.services.analytics.dataset import Dataset


def summary(ds: Dataset) -> dict:
    earning = [d for d in ds.deals if d.stage in finance.EARNING_STAGES]
    rows = [(d, finance.money(d)) for d in earning]
    in_range = [(d, m) for d, m in rows if ds.in_range(d.closed_at or d.created_at)]

    def total(key: str, items: list) -> float:
        return round(sum(m[key] for _, m in items), 2)

    outstanding = sorted(
        [
            {"deal_id": d.id, "code": d.code, "buyer": d.buyer.name, "property": d.property.title,
             "employee": d.user.name, "expected": m["expected"], "received": m["received"], "pending": m["pending"],
             "stage": d.stage, "closed_at": d.closed_at}
            for d, m in rows if m["pending"] > 0
        ],
        key=lambda r: -r["pending"],
    )[:12]

    monthly: dict[str, dict] = defaultdict(lambda: {"expected": 0.0, "received": 0.0, "partner": 0.0})
    for deal, m in in_range:
        monthly[month_key(deal.closed_at or deal.created_at)]["expected"] += m["expected"]
    for payment in ds.payments:
        if ds.in_range(payment.received_on):
            key = "received" if payment.kind == "brokerage" else "partner" if payment.kind == "partner" else None
            if key:
                monthly[month_key(payment.received_on)][key] += payment.amount

    return {
        "expected": total("expected", in_range),
        "received": total("received", in_range),
        "pending": total("pending", in_range),
        "partner_due": total("partner_due", in_range),
        "partner_paid": total("partner_paid", in_range),
        "incentive_due": total("incentive_due", in_range),
        "net": total("net", in_range),
        "lifetime_pending": total("pending", rows),
        "outstanding": outstanding,
        "monthly": [{"month": k, **{kk: round(vv, 2) for kk, vv in v.items()}} for k, v in sorted(monthly.items())],
    }
