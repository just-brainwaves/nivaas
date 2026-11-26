"""A believable Vadodara brokerage with a year of history, for demos and testing."""

from datetime import timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.clock import now
from app.models.contact import Contact, Requirement
from app.models.pipeline import Lead
from app.models.system import Notification
from app.models.whatsapp import WaConversation, WaMessage
from app.seed.demo import customers, extras, inventory, pipeline, team
from app.seed.demo.common import rng
from app.services.matching import engine

INBOUND = [
    "Hi, is the 3 BHK in Gotri still available?", "Please share a few options near Alkapuri under 90 lakh",
    "Can we see the flat this Sunday morning?", "What is the final price for the Sevasi villa?",
    "Looking for an office on Sun Pharma Road for rent", "Thanks, the photos look good. Is parking covered?",
]
OUTBOUND = [
    "Namaste, yes it is available. Would Saturday at 11 work for a visit?", "Sharing three options that fit your budget.",
    "Sure, I will confirm the time with the owner and get back.", "The owner is open to a small negotiation after the visit.",
]


def _whatsapp(db: Session, buyers: list) -> None:
    for buyer in rng.sample(buyers, 16):
        start = now() - timedelta(days=rng.randint(0, 12), hours=rng.randint(0, 8))
        convo = WaConversation(contact_id=buyer.id, phone=buyer.phone, assigned_to_id=buyer.assigned_to_id, last_message_at=start)
        db.add(convo)
        db.flush()
        moment = start
        for turn in range(rng.randint(2, 6)):
            incoming = turn % 2 == 0
            body = rng.choice(INBOUND if incoming else OUTBOUND)
            moment += timedelta(minutes=rng.randint(3, 90))
            db.add(WaMessage(conversation_id=convo.id, direction="in" if incoming else "out", body=body,
                             status="received" if incoming else rng.choice(["delivered", "read", "read"]),
                             sent_by_id=None if incoming else buyer.assigned_to_id, at=moment))
            convo.last_preview, convo.last_message_at = body, moment
        convo.unread = rng.choice([0, 0, 1, 2])


def _restore_ages(db: Session) -> None:
    """Seeding touches rows after creation, which bumps updated_at to now.

    Explicit core updates set a believable last activity time instead, so
    boards and timelines read like a real year of work.
    """
    for model in (Lead, Contact):
        rows = db.execute(select(model.id, model.created_at)).all()
        for row_id, created in rows:
            age = max((now() - created).days, 0)
            touched = min(created + timedelta(days=rng.randint(0, max(age, 1)), hours=rng.randint(0, 8)), now())
            db.execute(update(model).where(model.id == row_id).values(updated_at=touched))


def build(db: Session) -> None:
    people = team.build(db)
    stock = inventory.build(db, people)
    buyers = customers.build(db, people)
    db.flush()
    pipeline.build(db, buyers, stock["properties"])
    _whatsapp(db, buyers)
    db.flush()
    for req in db.scalars(select(Requirement).where(Requirement.is_active)).unique():
        engine.for_requirement(db, req)
    db.flush()
    extras.build(db, people)
    db.flush()
    _restore_ages(db)
    owner = people["owner"]
    for title, body, link, kind in [
        ("Welcome to Nivaas", "Your Vadodara workspace is ready with a year of sample activity.", "/", "info"),
        ("3 hot leads need attention", "They have not been contacted in four days.", "/leads", "alert"),
        ("Brokerage received", "₹1.6 L credited against a closed deal.", "/finance", "deal"),
    ]:
        db.add(Notification(user_id=owner.id, title=title, body=body, link=link, kind=kind))
