"""Demand versus supply by budget, property type and configuration, plus funnels."""

from collections import Counter

from app.models.pipeline import LEAD_STAGES
from app.services.analytics.dataset import Dataset

LIVE = {"available", "on_hold", "negotiation"}
LAKH = 100_000
BANDS = [
    ("Under 30L", 0, 30 * LAKH), ("30L to 50L", 30 * LAKH, 50 * LAKH), ("50L to 75L", 50 * LAKH, 75 * LAKH),
    ("75L to 1Cr", 75 * LAKH, 100 * LAKH), ("1Cr to 1.5Cr", 100 * LAKH, 150 * LAKH),
    ("1.5Cr to 2.5Cr", 150 * LAKH, 250 * LAKH), ("Above 2.5Cr", 250 * LAKH, float("inf")),
]


def _band(value: float | None) -> str | None:
    if not value:
        return None
    return next(label for label, low, high in BANDS if low <= value < high)


def budgets(ds: Dataset) -> list[dict]:
    demand = Counter(_band(r.budget_max) for r in ds.requirements if r.transaction == "sale")
    supply = Counter(_band(p.asking_price) for p in ds.properties if p.transaction == "sale" and p.status in LIVE)
    return [{"band": label, "demand": demand[label], "supply": supply[label]} for label, _, _ in BANDS]


def categories(ds: Dataset) -> list[dict]:
    names = {p.category_id: p.category.name for p in ds.properties}
    demand = Counter(r.category_id for r in ds.requirements if r.category_id)
    supply = Counter(p.category_id for p in ds.properties if p.status in LIVE)
    keys = set(demand) | set(supply)
    rows = [{"category": names.get(k, "Other"), "demand": demand[k], "supply": supply[k]} for k in keys]
    return sorted(rows, key=lambda r: -(r["demand"] + r["supply"]))


def configurations(ds: Dataset) -> list[dict]:
    label = lambda n: f"{n} BHK" if n < 5 else "5+ BHK"
    demand = Counter(label(r.bhk_min) for r in ds.requirements if r.bhk_min)
    supply = Counter(label(p.bhk) for p in ds.properties if p.bhk and p.status in LIVE)
    order = [label(n) for n in range(1, 6)]
    return [{"bhk": key, "demand": demand[key], "supply": supply[key]} for key in order]


def funnel(ds: Dataset) -> list[dict]:
    """How many leads reached each stage. Lost leads count only at entry."""
    leads = [l for l in ds.leads if ds.in_range(l.created_at)]
    reached = Counter()
    for lead in leads:
        if lead.stage == "lost":
            continue
        for stage in LEAD_STAGES[: LEAD_STAGES.index(lead.stage) + 1]:
            reached[stage] += 1
    reached["new"] = len(leads)
    total = len(leads) or 1
    steps = ["new", "contacted", "qualified", "shared", "visit", "negotiation", "converted"]
    return [{"stage": s, "count": reached[s], "rate": round(reached[s] / total * 100, 1)} for s in steps]


def sources(ds: Dataset) -> list[dict]:
    leads = [l for l in ds.leads if ds.in_range(l.created_at)]
    totals = Counter(l.source for l in leads)
    won = Counter(l.source for l in leads if l.stage == "converted")
    return sorted(
        [{"source": s, "leads": n, "converted": won[s], "rate": round(won[s] / n * 100, 1)} for s, n in totals.items()],
        key=lambda r: -r["leads"],
    )


def visit_outcomes(ds: Dataset) -> dict:
    visits = [v for v in ds.visits if ds.in_range(v.scheduled_at)]
    status = Counter(v.status for v in visits)
    completed = [v for v in visits if v.status == "completed"]
    visited_pairs = {(v.contact_id, v.property_id) for v in completed}
    won = sum(1 for d in ds.deals if d.stage == "closed" and (d.buyer_id, d.property_id) in visited_pairs)
    interest = [v.interest for v in completed if v.interest]
    return {
        "by_status": [{"status": k, "count": v} for k, v in status.most_common()],
        "completed": len(completed),
        "conversion": round(won / len(completed) * 100, 1) if completed else 0,
        "avg_interest": round(sum(interest) / len(interest), 1) if interest else None,
    }
