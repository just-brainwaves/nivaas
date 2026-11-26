"""Site visits, deals, negotiations and brokerage payments."""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now, today
from app.models.contact import Contact
from app.models.deal import Deal, Negotiation, Payment
from app.models.pipeline import Lead
from app.models.property import Property
from app.models.visit import SiteVisit
from app.seed.demo.common import past, rng, round_to, work_hour

FEEDBACK = [
    "Liked the layout, wants to compare with one more option", "Loved the society amenities", "Felt the price is on the higher side",
    "Kitchen is smaller than expected", "Very keen, discussing with family", "Location works well for office commute",
]


def _visits(db: Session, buyers: list[Contact], props: list[Property]) -> None:
    open_stock = [p for p in props if p.status in ("available", "on_hold", "negotiation")]
    for _ in range(170):
        buyer, prop = rng.choice(buyers), rng.choice(props)
        when = work_hour(past(330, 1))
        status = rng.choices(["completed", "cancelled", "no_show", "rescheduled"], weights=[74, 10, 9, 7])[0]
        db.add(SiteVisit(contact_id=buyer.id, property_id=prop.id, user_id=buyer.assigned_to_id, scheduled_at=when, status=status,
                         meeting_point=prop.society, interest=rng.randint(2, 5) if status == "completed" else None,
                         feedback=rng.choice(FEEDBACK) if status == "completed" else "", created_at=when - timedelta(days=2)))
    for day_offset, count in ((0, 6), (1, 5), (2, 4), (4, 3)):
        for _ in range(count):
            buyer, prop = rng.choice(buyers), rng.choice(open_stock)
            when = (now() + timedelta(days=day_offset)).replace(hour=rng.randint(10, 18), minute=rng.choice([0, 30]), second=0)
            db.add(SiteVisit(contact_id=buyer.id, property_id=prop.id, user_id=buyer.assigned_to_id, scheduled_at=when,
                             status=rng.choice(["scheduled", "confirmed"]), meeting_point=prop.society))


def _deal(db: Session, index: int, prop: Property, buyer: Contact, stage: str, closed_at=None) -> Deal:
    final = round_to(prop.effective_price * rng.uniform(0.93, 0.99), 1000 if prop.transaction == "rent" else 25_000)
    rent = prop.transaction != "sale"
    deal = Deal(
        code=f"DL-{index:04d}", buyer_id=buyer.id, seller_id=prop.owner_id, property_id=prop.id, user_id=buyer.assigned_to_id,
        partner_id=prop.partner_id, stage=stage, asking_price=prop.effective_price,
        final_amount=final if stage in ("token", "booked", "closed") else None,
        token_amount=round_to(final * 0.05, 10_000) if stage in ("token", "booked", "closed") and not rent else None,
        brokerage_mode="fixed" if rent else "percent", brokerage_value=final if rent else rng.choice([1.0, 1.0, 1.5, 2.0]),
        partner_share_pct=rng.choice([25, 30, 50]) if prop.partner_id else 0, incentive_pct=10,
        closed_at=closed_at, expected_close=today() + timedelta(days=rng.randint(7, 45)) if stage != "closed" else None,
        lost_reason="Buyer chose another project" if stage == "lost" else "",
        created_at=(closed_at or now()) - timedelta(days=rng.randint(12, 40)),
    )
    db.add(deal)
    db.flush()
    ask = prop.effective_price
    for step in range(rng.randint(1, 3)):
        db.add(Negotiation(deal_id=deal.id, party="buyer", amount=round_to(ask * (0.86 + step * 0.04), 10_000),
                           at=deal.created_at + timedelta(days=step * 3 + 1)))
        db.add(Negotiation(deal_id=deal.id, party="seller", amount=round_to(ask * (0.99 - step * 0.02), 10_000),
                           at=deal.created_at + timedelta(days=step * 3 + 2)))
    return deal


def _payments(db: Session, deal: Deal) -> None:
    expected = deal.final_amount * deal.brokerage_value / 100 if deal.brokerage_mode == "percent" else deal.brokerage_value
    received_share = rng.choices([1.0, 0.5, 0.0], weights=[70, 18, 12])[0]
    base = deal.closed_at.date() if deal.closed_at else today()
    if received_share:
        db.add(Payment(deal_id=deal.id, kind="brokerage", amount=round(expected * received_share, 0), mode=rng.choice(["bank", "upi", "cheque"]),
                       received_on=min(base + timedelta(days=rng.randint(2, 20)), today()), reference=f"UTR{rng.randint(100000, 999999)}"))
    if deal.partner_share_pct and received_share == 1.0:
        db.add(Payment(deal_id=deal.id, kind="partner", amount=round(expected * deal.partner_share_pct / 100, 0), mode="bank",
                       received_on=min(base + timedelta(days=25), today())))


def _closing_dates(count: int) -> list:
    """Spread closings over twelve months with gentle growth, so every month has activity."""
    weights = [1 + month * 0.12 for month in range(12)]
    months = rng.choices(range(12), weights=weights, k=count)
    dates = []
    for month in months:
        days_ago = (11 - month) * 30 + rng.randint(0, 29)
        dates.append(work_hour(now() - timedelta(days=max(days_ago, 0))))
    return dates


def _convert(db: Session, buyer: Contact, closed) -> None:
    buyer.status = "converted"
    lead = db.scalar(select(Lead).where(Lead.contact_id == buyer.id))
    if lead:
        lead.stage, lead.converted_at = "converted", closed


def build(db: Session, buyers: list[Contact], props: list[Property]) -> None:
    _visits(db, buyers, props)
    counter = 1
    pool = [b for b in buyers if b.status in ("active", "converted")]
    sold = [p for p in props if p.status in ("sold", "rented")]
    for prop, closed in zip(sold, _closing_dates(len(sold))):
        buyer = rng.choice(pool)
        deal = _deal(db, counter, prop, buyer, "closed", min(closed, now()))
        _convert(db, buyer, deal.closed_at)
        _payments(db, deal)
        counter += 1
    for prop in props:
        if prop.status == "negotiation":
            _deal(db, counter, prop, rng.choice(pool), "negotiation")
            counter += 1
        elif prop.status == "on_hold":
            deal = _deal(db, counter, prop, rng.choice(pool), rng.choice(["token", "booked"]))
            counter += 1
            if rng.random() < 0.5:
                _payments(db, deal)
    for prop in rng.sample([p for p in props if p.status == "available"], 6):
        _deal(db, counter, prop, rng.choice(pool), rng.choice(["interested", "shared", "visited", "lost"]))
        counter += 1
