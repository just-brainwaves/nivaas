"""Buyers, their requirements, leads, timelines and follow ups."""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.contact import Contact, Requirement
from app.models.location import Locality, LocalityLink
from app.models.pipeline import Activity, FollowUp, Lead
from app.models.property import PropertyCategory
from app.seed.demo.common import AMENITIES, SOURCE_WEIGHTS, SOURCES, name, past, phone, rng, round_to, work_hour
from app.seed.demo.inventory import CARPET, TIER_PSF
from app.seed.vadodara import LOCALITIES

NOTES = [
    "Wants a quiet society close to school", "Prefers east facing home", "Looking to shift before Diwali",
    "Upgrading from a 2 BHK", "Needs covered parking for two cars", "Budget is firm, loan pre approved",
    "Interested in ready possession only", "Parents will live with them, low floor preferred",
]
CALL_NOTES = [
    "Discussed budget and preferred areas", "Shared three options on WhatsApp", "Customer asked for more photos",
    "Planning a visit this weekend", "Wants a better price on the shortlisted flat", "Spouse will join for the next visit",
]


def _stage(age_days: int) -> str:
    if age_days < 7:
        return rng.choice(["new", "assigned", "contacted"])
    pool = [("contacted", 18), ("qualified", 20), ("shared", 18), ("visit", 12), ("negotiation", 6), ("lost", 16), ("converted", 2)]
    labels, weights = zip(*pool)
    return rng.choices(labels, weights=weights)[0]


def _requirement(contact: Contact, places: list[Locality], tiers: dict, graph: dict, categories: dict) -> Requirement:
    anchor = rng.choice(places)
    nearby = list(graph.get(anchor.id, []))
    chosen = [anchor.id, *rng.sample(nearby, min(len(nearby), rng.randint(0, 2)))]
    bhk = rng.choices([1, 2, 3, 4], weights=[8, 40, 40, 12])[0]
    psf = sum(TIER_PSF[tiers[anchor.name]]) / 2
    mid = sum(CARPET[bhk]) / 2 * psf
    transaction = "rent" if rng.random() < 0.16 else "sale"
    top = round_to(mid * rng.uniform(0.85, 1.3), 100_000)
    if transaction == "rent":
        top = round_to(mid * 0.003, 1000)
    category = categories["Villa / Bungalow"] if bhk == 4 and rng.random() < 0.4 else categories["Residential Apartment"]
    return Requirement(
        contact_id=contact.id, label=f"{bhk} BHK {'to rent' if transaction == 'rent' else 'to buy'} around {anchor.name}",
        category_id=category.id, transaction=transaction, budget_min=round_to(top * 0.65, 1000), budget_max=top,
        locality_ids=chosen, bhk_min=bhk, bhk_max=bhk if rng.random() < 0.7 else bhk + 1,
        area_min=CARPET[bhk][0] * 0.9, area_max=CARPET[bhk][1] * 1.15, parking_required=rng.random() < 0.55,
        furnishing=rng.choice(["any", "any", "semi_furnished", "furnished"]), amenities=rng.sample(AMENITIES, rng.randint(0, 3)),
        must_have=["transaction", "budget"] + (["bhk"] if rng.random() < 0.3 else []),
        timeline=rng.choice(["immediate", "1_month", "3_months", "6_months"]), payment_mode=rng.choice(["loan", "loan", "self"]),
        created_at=contact.created_at,
    )


def build(db: Session, team: dict, count: int = 150) -> list[Contact]:
    sales = team["sales"]
    places = list(db.scalars(select(Locality)).unique())
    tiers = {row[0]: row[6] for row in LOCALITIES}
    categories = {c.name: c for c in db.scalars(select(PropertyCategory))}
    graph: dict[int, list[int]] = {}
    for link in db.scalars(select(LocalityLink)):
        graph.setdefault(link.locality_id, []).append(link.neighbor_id)

    buyers = []
    for index in range(count):
        created = past(365, 0)
        owner = rng.choice(sales)
        age = (now() - created).days
        stage = _stage(age)
        priority = rng.choices(["hot", "warm", "cold"], weights=[22, 50, 28])[0]
        buyer = Contact(
            code=f"CT-{100 + index:04d}", name=name(), phone=phone(), is_buyer=True, assigned_to_id=owner.id,
            created_by_id=owner.id, source=rng.choices(SOURCES, weights=SOURCE_WEIGHTS)[0], priority=priority,
            status={"lost": "lost", "converted": "converted", "new": "new"}.get(stage, "active"),
            whatsapp_opt_in=rng.random() < 0.8, notes=rng.choice(NOTES), created_at=created, updated_at=created,
        )
        buyer.whatsapp = buyer.phone
        db.add(buyer)
        db.flush()
        db.add(_requirement(buyer, places, tiers, graph, categories))
        if rng.random() < 0.15:
            db.add(_requirement(buyer, places, tiers, graph, categories))

        lead = Lead(contact_id=buyer.id, stage=stage, priority=priority, source=buyer.source, assigned_to_id=owner.id,
                    lost_reason=rng.choice(["Budget mismatch", "Bought elsewhere", "Plan postponed", "Not reachable"]) if stage == "lost" else "",
                    created_at=created, updated_at=created + timedelta(days=min(age, rng.randint(0, 20))))
        db.add(lead)
        db.flush()
        db.add(Activity(contact_id=buyer.id, lead_id=lead.id, user_id=owner.id, kind="lead",
                        summary=f"Lead opened from {buyer.source.replace('_', ' ')}", at=created))
        for _ in range(rng.randint(0, 4)):
            when = created + timedelta(days=rng.randint(0, max(age, 1)))
            db.add(Activity(contact_id=buyer.id, lead_id=lead.id, user_id=owner.id, kind=rng.choice(["call", "call", "whatsapp", "note"]),
                            summary=rng.choice(CALL_NOTES), at=work_hour(min(when, now()))))
        _followups(db, buyer, lead, owner, stage, created)
        buyers.append(buyer)
    return buyers


def _followups(db: Session, buyer: Contact, lead: Lead, owner, stage: str, created) -> None:
    for _ in range(rng.randint(1, 3)):
        due = work_hour(created + timedelta(days=rng.randint(1, 40)))
        if due < now():
            db.add(FollowUp(contact_id=buyer.id, lead_id=lead.id, user_id=owner.id, due_at=due, channel=rng.choice(["call", "whatsapp", "meeting"]),
                            status="done", completed_at=due + timedelta(minutes=rng.randint(5, 600)), outcome=rng.choice(CALL_NOTES)))
    if stage in ("converted", "lost"):
        return
    roll = rng.random()
    offset = timedelta(days=-rng.randint(1, 6)) if roll < 0.22 else timedelta(0) if roll < 0.45 else timedelta(days=rng.randint(1, 10))
    due = work_hour(now() + offset)
    db.add(FollowUp(contact_id=buyer.id, lead_id=lead.id, user_id=owner.id, due_at=due, channel=rng.choice(["call", "call", "whatsapp", "meeting"]),
                    note=rng.choice(["Check feedback on shared options", "Confirm visit timing", "Discuss revised budget", "Share new listings"])))
    lead.next_followup_at = due
