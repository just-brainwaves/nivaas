from datetime import date, datetime

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.clock import now
from app.core.database import Base
from app.models.contact import Contact
from app.models.mixins import Timestamped
from app.models.property import Property
from app.models.user import User

DEAL_STAGES = ["interested", "shared", "visited", "negotiation", "token", "booked", "closed", "lost"]


class Deal(Timestamped, Base):
    __tablename__ = "deals"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("contacts.id"), index=True)
    seller_id: Mapped[int | None] = mapped_column(ForeignKey("contacts.id"))
    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    partner_id: Mapped[int | None] = mapped_column(ForeignKey("contacts.id"))

    stage: Mapped[str] = mapped_column(String(16), default="interested", index=True)
    asking_price: Mapped[float] = mapped_column(default=0)
    final_amount: Mapped[float | None]
    token_amount: Mapped[float | None]
    booking_amount: Mapped[float | None]
    expected_close: Mapped[date | None]
    closed_at: Mapped[datetime | None] = mapped_column(index=True)
    lost_reason: Mapped[str] = mapped_column(String(160), default="")

    brokerage_mode: Mapped[str] = mapped_column(String(10), default="percent")
    brokerage_value: Mapped[float] = mapped_column(default=1.0)
    partner_share_pct: Mapped[float] = mapped_column(default=0)
    incentive_pct: Mapped[float] = mapped_column(default=10)
    notes: Mapped[str] = mapped_column(Text, default="")

    buyer: Mapped[Contact] = relationship(foreign_keys=[buyer_id], lazy="joined")
    seller: Mapped[Contact | None] = relationship(foreign_keys=[seller_id], lazy="joined")
    partner: Mapped[Contact | None] = relationship(foreign_keys=[partner_id], lazy="joined")
    property: Mapped[Property] = relationship(lazy="joined")
    user: Mapped[User] = relationship(lazy="joined")
    payments: Mapped[list["Payment"]] = relationship(back_populates="deal", cascade="all, delete-orphan")
    offers: Mapped[list["Negotiation"]] = relationship(back_populates="deal", cascade="all, delete-orphan", order_by="Negotiation.at")


class Negotiation(Base):
    __tablename__ = "negotiations"

    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id", ondelete="CASCADE"), index=True)
    party: Mapped[str] = mapped_column(String(10))
    amount: Mapped[float]
    note: Mapped[str] = mapped_column(String(240), default="")
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    at: Mapped[datetime] = mapped_column(default=now)

    deal: Mapped[Deal] = relationship(back_populates="offers")


class Payment(Base):
    """Money movement tied to a deal: brokerage received or shares paid out."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(16), default="brokerage", index=True)
    amount: Mapped[float]
    received_on: Mapped[date] = mapped_column(index=True)
    mode: Mapped[str] = mapped_column(String(20), default="bank")
    reference: Mapped[str] = mapped_column(String(80), default="")
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    deal: Mapped[Deal] = relationship(back_populates="payments")
