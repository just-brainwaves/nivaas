from datetime import datetime

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.contact import Contact
from app.models.mixins import Timestamped
from app.models.property import Property
from app.models.user import User

VISIT_STATUSES = ["scheduled", "confirmed", "completed", "cancelled", "rescheduled", "no_show"]


class SiteVisit(Timestamped, Base):
    __tablename__ = "site_visits"

    id: Mapped[int] = mapped_column(primary_key=True)
    contact_id: Mapped[int] = mapped_column(ForeignKey("contacts.id", ondelete="CASCADE"), index=True)
    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    lead_id: Mapped[int | None] = mapped_column(ForeignKey("leads.id", ondelete="SET NULL"))
    scheduled_at: Mapped[datetime] = mapped_column(index=True)
    meeting_point: Mapped[str] = mapped_column(String(160), default="")
    status: Mapped[str] = mapped_column(String(16), default="scheduled", index=True)
    interest: Mapped[int | None]
    feedback: Mapped[str] = mapped_column(Text, default="")
    objections: Mapped[str] = mapped_column(String(240), default="")
    next_action: Mapped[str] = mapped_column(String(160), default="")
    checked_in_at: Mapped[datetime | None]
    check_lat: Mapped[float | None]
    check_lng: Mapped[float | None]

    contact: Mapped[Contact] = relationship(lazy="joined")
    property: Mapped[Property] = relationship(lazy="joined")
    user: Mapped[User] = relationship(lazy="joined")
