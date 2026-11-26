from sqlalchemy import JSON, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.contact import Requirement
from app.models.mixins import Timestamped
from app.models.property import Property


class PropertyMatch(Timestamped, Base):
    """Remembered match between a requirement and a property."""

    __tablename__ = "property_matches"
    __table_args__ = (UniqueConstraint("requirement_id", "property_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    requirement_id: Mapped[int] = mapped_column(ForeignKey("requirements.id", ondelete="CASCADE"), index=True)
    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    score: Mapped[float] = mapped_column(index=True)
    tier: Mapped[str] = mapped_column(String(12))
    state: Mapped[str] = mapped_column(String(12), default="suggested", index=True)
    breakdown: Mapped[list[dict]] = mapped_column(JSON, default=list)

    requirement: Mapped[Requirement] = relationship(lazy="joined")
    property: Mapped[Property] = relationship(lazy="joined")
