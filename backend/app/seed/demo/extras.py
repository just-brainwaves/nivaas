"""Finishing touches so every screen has something real to show.

Photos, sign in times, a manager's own book, notes, seller and partner
timelines, listing history, an audit trail, notifications and a short
assistant conversation.
"""

import json
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.assistant import AssistantMessage
from app.models.contact import Contact
from app.models.deal import Deal, Payment
from app.models.pipeline import Activity, FollowUp, Lead
from app.models.visit import SiteVisit
from app.models.property import Property, PropertyHistory
from app.models.system import AuditLog, Notification
from app.models.user import User
from app.seed.demo.common import rng

PHOTOS = json.loads((Path(__file__).resolve().parents[1] / "photos.json").read_text())

KIND_BY_CATEGORY = {
    "Residential Apartment": "apartment", "Builder Floor": "apartment", "Independent House": "house",
    "Villa / Bungalow": "villa", "Residential Plot": "land", "Agricultural Land": "land",
    "Commercial Shop": "shop", "Office Space": "office", "Showroom": "showroom",
    "Commercial Building": "office", "Industrial Property": "industrial",
}

INSIDE = {
    "apartment": ["living", "bedroom", "kitchen", "bathroom"], "house": ["living", "bedroom", "kitchen"],
    "villa": ["living", "bedroom", "kitchen", "bathroom"], "office": ["office_interior", "office_interior"],
    "shop": ["showroom"], "showroom": ["showroom", "showroom"], "industrial": ["industrial"], "land": ["land"],
}


def photo_set(category: str, seed: int) -> list[str]:
    """A cover that fits the property type, followed by a few matching rooms."""
    kind = KIND_BY_CATEGORY.get(category, "apartment")
    def pick(pool: list[str], offset: int) -> str | None:
        mixed = (seed * 2654435761 + offset * 40503) % 4294967296
        return pool[(mixed >> 7) % len(pool)] if pool else None

    chosen = [pick(PHOTOS.get(kind) or PHOTOS["apartment"], 0)]
    for offset, room in enumerate(INSIDE[kind], start=1):
        chosen.append(pick(PHOTOS.get(room, []), offset))
    return list(dict.fromkeys(p for p in chosen if p))


def _photos(db: Session) -> None:
    for prop in db.scalars(select(Property)).unique():
        prop.images = photo_set(prop.category.name, prop.id)


def _logins(db: Session) -> None:
    for user in db.scalars(select(User)):
        user.last_login_at = now() - timedelta(hours=rng.randint(0, 40), minutes=rng.randint(0, 59))


def _manager_book(db: Session, manager: User) -> None:
    buyers = db.scalars(select(Contact).where(Contact.is_buyer, Contact.assigned_to_id != manager.id)).all()
    chosen = rng.sample(list(buyers), min(14, len(buyers)))
    ids = [c.id for c in chosen]
    for contact in chosen:
        contact.assigned_to_id = contact.created_by_id = manager.id
    # The work on these customers moves with them, so her scorecard reflects it
    db.execute(update(Lead).where(Lead.contact_id.in_(ids)).values(assigned_to_id=manager.id))
    db.execute(update(Activity).where(Activity.contact_id.in_(ids)).values(user_id=manager.id))
    db.execute(update(FollowUp).where(FollowUp.contact_id.in_(ids)).values(user_id=manager.id))
    db.execute(update(SiteVisit).where(SiteVisit.contact_id.in_(ids)).values(user_id=manager.id))
    db.execute(update(Deal).where(Deal.buyer_id.in_(ids)).values(user_id=manager.id))


SELLER_NOTES = [
    "Wants a quick sale, already shortlisted a new flat in Sevasi.", "Prefers calls after 6 pm. Keys are with the society watchman.",
    "Open to a small negotiation if the buyer pays the token within a week.", "Inherited property, all three siblings must sign the papers.",
    "Moving to Pune for work, the flat is vacant and ready for visits.", "Expects the full amount by cheque, no cash component.",
]
PARTNER_NOTES = [
    "Strong in Alkapuri and Old Padra Road resale. Shares leads weekly.", "Handles NRI clients, usually wants a 50 percent split.",
    "Good for commercial rentals near Sayajigunj.", "Reliable for new launches in Bhayli and Vasna Bhayli Road.",
]
BUYER_NOTES = [
    "Daughter starting school nearby next June, timeline matters.", "Home loan pre approved, wants possession within three months.",
    "Looking for a vastu friendly east facing home.", "Needs covered parking for two cars.",
]
SELLER_TIMELINE = [
    ("call", "Discussed the asking price and agreed to share it with active buyers."),
    ("meeting", "Visited the property to take measurements and photos."),
    ("note", "Verified the sale deed and society NOC copies."),
    ("whatsapp", "Sent the listing link with photos for the owner to approve."),
    ("call", "Owner confirmed the flat is still available."),
]
PARTNER_TIMELINE = [
    ("call", "Weekly sync on shared inventory and open requirements."),
    ("meeting", "Met at the office to agree on the brokerage split."),
    ("whatsapp", "Received three new listings from the partner network."),
]


def _notes_and_timelines(db: Session) -> None:
    for contact in db.scalars(select(Contact)):
        if not contact.notes:
            pool = SELLER_NOTES if contact.is_seller else PARTNER_NOTES if contact.is_partner else BUYER_NOTES
            contact.notes = rng.choice(pool)
        has_history = db.scalar(select(Activity.id).where(Activity.contact_id == contact.id).limit(1))
        if has_history:
            continue
        script = PARTNER_TIMELINE if contact.is_partner else SELLER_TIMELINE
        moment = contact.created_at
        for kind, summary in rng.sample(script, min(len(script), rng.randint(2, 4))):
            moment = min(moment + timedelta(days=rng.randint(1, 20), hours=rng.randint(1, 6)), now())
            db.add(Activity(contact_id=contact.id, user_id=contact.assigned_to_id, kind=kind, summary=summary, at=moment))


def _listing_history(db: Session) -> None:
    for prop in db.scalars(select(Property)).unique():
        db.add(PropertyHistory(property_id=prop.id, field="listed", new_value=str(int(prop.asking_price or prop.rent or 0)),
                               user_id=prop.added_by_id, at=prop.created_at))
        if rng.random() < 0.45:
            when = min(prop.created_at + timedelta(days=rng.randint(10, 60)), now())
            db.add(PropertyHistory(property_id=prop.id, field="reconfirmed", user_id=prop.added_by_id, at=when))
            prop.reconfirmed_at = when


def _audit(db: Session, users: list[User]) -> None:
    props = db.scalars(select(Property)).unique().all()
    contacts = db.scalars(select(Contact)).all()
    deals = db.scalars(select(Deal)).unique().all()
    payments = db.scalars(select(Payment)).all()
    for _ in range(140):
        user = rng.choice(users)
        at = now() - timedelta(days=rng.randint(0, 45), hours=rng.randint(0, 10), minutes=rng.randint(0, 59))
        roll = rng.random()
        if roll < 0.25:
            entry = AuditLog(user_id=user.id, action="login", entity="user", entity_id=user.id)
        elif roll < 0.45:
            p = rng.choice(props)
            entry = AuditLog(user_id=user.id, action="update", entity="property", entity_id=p.id, detail={"code": p.code, "field": rng.choice(["asking_price", "status", "furnishing"])})
        elif roll < 0.62:
            c = rng.choice(contacts)
            entry = AuditLog(user_id=user.id, action=rng.choice(["create", "update", "assign"]), entity="contact", entity_id=c.id, detail={"name": c.name})
        elif roll < 0.8 and deals:
            d = rng.choice(deals)
            entry = AuditLog(user_id=user.id, action="update", entity="deal", entity_id=d.id, detail={"code": d.code, "stage": d.stage})
        elif payments:
            pay = rng.choice(payments)
            entry = AuditLog(user_id=user.id, action="payment", entity="deal", entity_id=pay.deal_id, detail={"kind": pay.kind, "amount": str(int(pay.amount))})
        else:
            continue
        entry.at = at
        entry.via = "assistant" if rng.random() < 0.08 else "app"
        db.add(entry)


NOTES = [
    ("alert", "Follow ups slipping", "{n} follow ups are overdue in your book.", "/followups"),
    ("match", "Strong match found", "A new listing scored above 85 for one of your buyers.", "/matching"),
    ("visit", "Visit confirmed", "Tomorrow's 11 am site visit is confirmed by the owner.", "/visits"),
    ("whatsapp", "New WhatsApp enquiry", "An unknown number asked about 2 BHK flats in Gotri.", "/whatsapp"),
    ("deal", "Token received", "The buyer paid the token amount on a deal you handle.", "/deals"),
    ("info", "Price reduced", "An owner lowered the asking price on a listing your buyers liked.", "/properties"),
    ("alert", "Listing needs reconfirming", "Five listings have not been reconfirmed in 30 days.", "/properties"),
]


def _notifications(db: Session, users: list[User]) -> None:
    for user in users:
        for kind, title, body, link in rng.sample(NOTES, rng.randint(4, 6)):
            at = now() - timedelta(hours=rng.randint(1, 96))
            db.add(Notification(user_id=user.id, kind=kind, title=title, body=body.format(n=rng.randint(3, 12)), link=link, is_read=rng.random() < 0.4, at=at))


ASK = ["How many properties sold this month?", "આ મહિને કેટલી પ્રોપર્ટી વેચાઈ?", "कौन से इलाके में सबसे ज्यादा खरीदार हैं?", "Show 2 BHK in Alkapuri under 70 lakh"]


def _assistant(db: Session, owner: User) -> None:
    from app.services.assistant import service

    db.flush()
    for question in ASK:
        try:
            service.handle(db, owner, question)
        except Exception:  # the demo should never fail on a sample question
            continue
    # Spread the sample chat over yesterday evening so it reads in order
    start = now() - timedelta(days=1, hours=3)
    rows = db.scalars(select(AssistantMessage).where(AssistantMessage.user_id == owner.id).order_by(AssistantMessage.id)).all()
    for step, message in enumerate(rows):
        message.at = start + timedelta(minutes=step * 2)


def build(db: Session, people: dict) -> None:
    users = list(db.scalars(select(User)))
    _photos(db)
    _logins(db)
    _manager_book(db, people["priya"])
    _notes_and_timelines(db)
    _listing_history(db)
    _audit(db, users)
    _notifications(db, users)
    _assistant(db, people["owner"])
