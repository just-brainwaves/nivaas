"""Employee scorecards built only from business activity inside the CRM."""

from collections import defaultdict

from app.core.clock import month_start, now, today
from app.services import finance
from app.services.analytics.dataset import Dataset


def scorecards(ds: Dataset) -> list[dict]:
    moment, this_month = now(), month_start(today())
    cards = {
        u.id: {
            "id": u.id, "name": u.name, "title": u.title, "accent": u.accent, "role": u.role.name,
            "target": u.monthly_target, "buyers": 0, "properties": 0, "followups_done": 0, "followups_overdue": 0,
            "visits_scheduled": 0, "visits_done": 0, "deals_closed": 0, "deals_this_month": 0,
            "brokerage": 0.0, "calls": 0,
        }
        for u in ds.users
    }

    def bump(user_id: int | None, key: str, amount: float = 1) -> None:
        if user_id in cards:
            cards[user_id][key] += amount

    for c in ds.buyers:
        if ds.in_range(c.created_at):
            bump(c.created_by_id, "buyers")
    for p in ds.properties:
        if ds.in_range(p.created_at):
            bump(p.added_by_id, "properties")
    for f in ds.followups:
        if f.status == "done" and ds.in_range(f.completed_at):
            bump(f.user_id, "followups_done")
            if f.channel == "call":
                bump(f.user_id, "calls")
        elif f.status == "pending" and f.due_at < moment:
            bump(f.user_id, "followups_overdue")
    for v in ds.visits:
        if ds.in_range(v.scheduled_at):
            bump(v.user_id, "visits_scheduled")
            if v.status == "completed":
                bump(v.user_id, "visits_done")
    for d in ds.deals:
        if d.stage == "closed" and ds.in_range(d.closed_at):
            bump(d.user_id, "deals_closed")
            bump(d.user_id, "brokerage", finance.money(d)["expected"])
        if d.stage == "closed" and d.closed_at and d.closed_at.date() >= this_month:
            bump(d.user_id, "deals_this_month")

    for card in cards.values():
        card["brokerage"] = round(card["brokerage"], 2)
        card["achievement"] = round(card["deals_this_month"] / card["target"] * 100) if card["target"] else 0
        card["score"] = round(
            card["deals_closed"] * 25 + card["visits_done"] * 4 + card["followups_done"] * 1
            + card["buyers"] * 2 + card["properties"] * 2 - card["followups_overdue"] * 2, 1,
        )
    return sorted(cards.values(), key=lambda c: -c["score"])


def commission_by_employee(ds: Dataset) -> list[dict]:
    totals: dict[int, dict] = defaultdict(lambda: {"expected": 0.0, "received": 0.0, "incentive": 0.0})
    names = {u.id: u.name for u in ds.users}
    for deal in ds.deals:
        if deal.stage in finance.EARNING_STAGES and ds.in_range(deal.closed_at or deal.created_at):
            m = finance.money(deal)
            row = totals[deal.user_id]
            row["expected"] += m["expected"]
            row["received"] += m["received"]
            row["incentive"] += m["incentive_due"]
    return [
        {"user_id": uid, "name": names.get(uid, "Former employee"), **{k: round(v, 2) for k, v in row.items()}}
        for uid, row in sorted(totals.items(), key=lambda kv: -kv[1]["expected"])
    ]
