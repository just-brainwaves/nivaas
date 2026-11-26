"""Brokerage arithmetic in one place.

Example: a ₹80,00,000 sale at 2 percent brokerage expects ₹1,60,000.
Partner share comes off the top, the employee incentive is taken from what remains.
"""

from app.models.deal import Deal

EARNING_STAGES = {"token", "booked", "closed"}


def deal_value(deal: Deal) -> float:
    return deal.final_amount or deal.asking_price or 0


def money(deal: Deal) -> dict:
    value = deal_value(deal)
    expected = value * deal.brokerage_value / 100 if deal.brokerage_mode == "percent" else deal.brokerage_value
    partner_due = expected * (deal.partner_share_pct or 0) / 100
    incentive_due = (expected - partner_due) * (deal.incentive_pct or 0) / 100

    paid = {"brokerage": 0.0, "partner": 0.0, "incentive": 0.0}
    for payment in deal.payments:
        paid[payment.kind] = paid.get(payment.kind, 0) + payment.amount

    return {
        "deal_value": round(value, 2),
        "expected": round(expected, 2),
        "received": round(paid["brokerage"], 2),
        "pending": round(max(expected - paid["brokerage"], 0), 2),
        "partner_due": round(partner_due, 2),
        "partner_paid": round(paid["partner"], 2),
        "incentive_due": round(incentive_due, 2),
        "incentive_paid": round(paid["incentive"], 2),
        "net": round(expected - partner_due - incentive_due, 2),
        "is_earning": deal.stage in EARNING_STAGES,
    }
