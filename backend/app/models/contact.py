from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import Timestamped
from app.models.user import User


class Contact(Timestamped, Base):
    """One real person or firm. Roles are flags so a buyer can also be a seller."""

    __tablename__ = "contacts"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    alt_phone: Mapped[str] = mapped_column(String(20), default="")
    email: Mapped[str] = mapped_column(String(160), default="")
    whatsapp: Mapped[str] = mapped_column(String(20), default="")
    whatsapp_opt_in: Mapped[bool] = mapped_column(default=False)
    address: Mapped[str] = mapped_column(String(240), default="")
    company: Mapped[str] = mapped_column(String(120), default="")
    source: Mapped[str] = mapped_column(String(30), default="walk_in", index=True)

    is_buyer: Mapped[bool] = mapped_column(default=False, index=True)
    is_seller: Mapped[bool] = mapped_column(default=False, index=True)
    is_partner: Mapped[bool] = mapped_column(default=False, index=True)

    status: Mapped[str] = mapped_column(String(20), default="new", index=True)
    priority: Mapped[str] = mapped_column(String(10), default="warm", index=True)
    partner_share_pct: Mapped[float | None]
    notes: Mapped[str] = mapped_column(Text, default="")

    assigned_to_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    assigned_to: Mapped[User | None] = relationship(foreign_keys=[assigned_to_id], lazy="joined")
    requirements: Mapped[list["Requirement"]] = relationship(back_populates="contact", cascade="all, delete-orphan")


class Requirement(Timestamped, Base):
    """What a buyer is looking for. A buyer may hold several at once."""

    __tablename__ = "requirements"

    id: Mapped[int] = mapped_column(primary_key=True)
    contact_id: Mapped[int] = mapped_column(ForeignKey("contacts.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(80), default="")
    category_id: Mapped[int | None] = mapped_column(ForeignKey("property_categories.id"))
    transaction: Mapped[str] = mapped_column(String(10), default="sale")
    budget_min: Mapped[float | None]
    budget_max: Mapped[float | None]
    locality_ids: Mapped[list[int]] = mapped_column(JSON, default=list)
    bhk_min: Mapped[int | None]
    bhk_max: Mapped[int | None]
    area_min: Mapped[float | None]
    area_max: Mapped[float | None]
    furnishing: Mapped[str] = mapped_column(String(20), default="any")
    parking_required: Mapped[bool] = mapped_column(default=False)
    floor_pref: Mapped[str] = mapped_column(String(20), default="any")
    amenities: Mapped[list[str]] = mapped_column(JSON, default=list)
    must_have: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["transaction", "budget"])
    timeline: Mapped[str] = mapped_column(String(30), default="3_months")
    payment_mode: Mapped[str] = mapped_column(String(20), default="loan")
    notes: Mapped[str] = mapped_column(Text, default="")
    is_active: Mapped[bool] = mapped_column(default=True, index=True)

    contact: Mapped[Contact] = relationship(back_populates="requirements", lazy="joined")
