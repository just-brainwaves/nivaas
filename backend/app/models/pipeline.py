from datetime import datetime

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.clock import now
from app.core.database import Base
from app.models.contact import Contact, Requirement
from app.models.mixins import Timestamped
from app.models.user import User

LEAD_STAGES = [
    "new", "assigned", "contacted", "qualified", "shared",
    "visit", "negotiation", "converted", "lost",
]


class Lead(Timestamped, Base):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(primary_key=True)
    contact_id: Mapped[int] = mapped_column(ForeignKey("contacts.id", ondelete="CASCADE"), index=True)
    requirement_id: Mapped[int | None] = mapped_column(ForeignKey("requirements.id", ondelete="SET NULL"))
    stage: Mapped[str] = mapped_column(String(20), default="new", index=True)
    priority: Mapped[str] = mapped_column(String(10), default="warm", index=True)
    source: Mapped[str] = mapped_column(String(30), default="walk_in", index=True)
    assigned_to_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    lost_reason: Mapped[str] = mapped_column(String(120), default="")
    next_followup_at: Mapped[datetime | None] = mapped_column(index=True)
    converted_at: Mapped[datetime | None]

    contact: Mapped[Contact] = relationship(lazy="joined")
    requirement: Mapped[Requirement | None] = relationship(lazy="joined")
    assigned_to: Mapped[User | None] = relationship(lazy="joined")


class Activity(Base):
    """Timeline entry. Every touch with a customer lands here."""

    __tablename__ = "activities"

    id: Mapped[int] = mapped_column(primary_key=True)
    contact_id: Mapped[int | None] = mapped_column(ForeignKey("contacts.id", ondelete="CASCADE"), index=True)
    lead_id: Mapped[int | None] = mapped_column(ForeignKey("leads.id", ondelete="CASCADE"), index=True)
    property_id: Mapped[int | None] = mapped_column(ForeignKey("properties.id", ondelete="SET NULL"))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    kind: Mapped[str] = mapped_column(String(20), index=True)
    summary: Mapped[str] = mapped_column(Text)
    at: Mapped[datetime] = mapped_column(default=now, index=True)

    user: Mapped[User | None] = relationship(lazy="joined")


class FollowUp(Timestamped, Base):
    __tablename__ = "followups"

    id: Mapped[int] = mapped_column(primary_key=True)
    lead_id: Mapped[int | None] = mapped_column(ForeignKey("leads.id", ondelete="CASCADE"), index=True)
    contact_id: Mapped[int] = mapped_column(ForeignKey("contacts.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    due_at: Mapped[datetime] = mapped_column(index=True)
    channel: Mapped[str] = mapped_column(String(20), default="call")
    note: Mapped[str] = mapped_column(String(240), default="")
    status: Mapped[str] = mapped_column(String(12), default="pending", index=True)
    outcome: Mapped[str] = mapped_column(String(240), default="")
    completed_at: Mapped[datetime | None]

    contact: Mapped[Contact] = relationship(lazy="joined")
    user: Mapped[User] = relationship(lazy="joined")
