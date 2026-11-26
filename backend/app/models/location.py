from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class City(Base):
    __tablename__ = "cities"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    state: Mapped[str] = mapped_column(String(80), default="Gujarat")
    is_default: Mapped[bool] = mapped_column(default=False)
    is_active: Mapped[bool] = mapped_column(default=True)
    lat: Mapped[float | None]
    lng: Mapped[float | None]


class Locality(Base):
    """An area inside a city. Sub localities point at their parent."""

    __tablename__ = "localities"

    id: Mapped[int] = mapped_column(primary_key=True)
    city_id: Mapped[int] = mapped_column(ForeignKey("cities.id"), index=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("localities.id"))
    name: Mapped[str] = mapped_column(String(100), index=True)
    zone: Mapped[str] = mapped_column(String(40), default="Central", index=True)
    pincode: Mapped[str] = mapped_column(String(10), default="")
    lat: Mapped[float | None]
    lng: Mapped[float | None]
    aliases: Mapped[list[str]] = mapped_column(JSON, default=list)
    is_active: Mapped[bool] = mapped_column(default=True)

    city: Mapped[City] = relationship(lazy="joined")


class LocalityLink(Base):
    """Nearby relationship used by matching. Stored in both directions."""

    __tablename__ = "locality_links"

    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id", ondelete="CASCADE"), primary_key=True)
    neighbor_id: Mapped[int] = mapped_column(ForeignKey("localities.id", ondelete="CASCADE"), primary_key=True)
