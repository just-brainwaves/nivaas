from datetime import datetime

from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.clock import now
from app.core.database import Base
from app.models.contact import Contact
from app.models.location import Locality
from app.models.mixins import Timestamped
from app.models.user import User


class PropertyCategory(Base):
    __tablename__ = "property_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    group: Mapped[str] = mapped_column(String(30), default="residential")
    has_bhk: Mapped[bool] = mapped_column(default=True)
    is_active: Mapped[bool] = mapped_column(default=True)


class Property(Timestamped, Base):
    __tablename__ = "properties"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    category_id: Mapped[int] = mapped_column(ForeignKey("property_categories.id"), index=True)
    transaction: Mapped[str] = mapped_column(String(10), default="sale", index=True)
    source: Mapped[str] = mapped_column(String(20), default="owner")
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("contacts.id"), index=True)
    partner_id: Mapped[int | None] = mapped_column(ForeignKey("contacts.id"))

    bhk: Mapped[int | None] = mapped_column(index=True)
    bathrooms: Mapped[int | None]
    balconies: Mapped[int | None]
    carpet_area: Mapped[float | None]
    builtup_area: Mapped[float | None]
    super_area: Mapped[float | None]
    plot_area: Mapped[float | None]
    floor: Mapped[int | None]
    total_floors: Mapped[int | None]
    furnishing: Mapped[str] = mapped_column(String(20), default="unfurnished")
    parking: Mapped[int] = mapped_column(default=0)
    lift: Mapped[bool] = mapped_column(default=False)
    amenities: Mapped[list[str]] = mapped_column(JSON, default=list)
    age_years: Mapped[int | None]
    construction: Mapped[str] = mapped_column(String(20), default="ready")
    facing: Mapped[str] = mapped_column(String(20), default="")
    road_width_ft: Mapped[int | None]

    asking_price: Mapped[float] = mapped_column(default=0, index=True)
    expected_price: Mapped[float | None]
    floor_price: Mapped[float | None]
    rent: Mapped[float | None]
    deposit: Mapped[float | None]
    maintenance: Mapped[float | None]
    brokerage_terms: Mapped[str] = mapped_column(String(120), default="")

    city_id: Mapped[int] = mapped_column(ForeignKey("cities.id"))
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"), index=True)
    society: Mapped[str] = mapped_column(String(120), default="")
    address: Mapped[str] = mapped_column(String(240), default="")
    pincode: Mapped[str] = mapped_column(String(10), default="")
    lat: Mapped[float | None]
    lng: Mapped[float | None]
    landmarks: Mapped[str] = mapped_column(String(200), default="")

    status: Mapped[str] = mapped_column(String(20), default="available", index=True)
    images: Mapped[list[str]] = mapped_column(JSON, default=list)
    added_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    reconfirmed_at: Mapped[datetime | None]

    category: Mapped[PropertyCategory] = relationship(lazy="joined")
    locality: Mapped[Locality] = relationship(lazy="joined")
    owner: Mapped[Contact | None] = relationship(foreign_keys=[owner_id], lazy="joined")
    added_by: Mapped[User] = relationship(lazy="joined")

    @property
    def effective_price(self) -> float:
        return (self.rent or 0) if self.transaction != "sale" else self.asking_price

    @property
    def area(self) -> float | None:
        return self.carpet_area or self.builtup_area or self.super_area or self.plot_area


class PropertyHistory(Base):
    __tablename__ = "property_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    field: Mapped[str] = mapped_column(String(30))
    old_value: Mapped[str] = mapped_column(String(60), default="")
    new_value: Mapped[str] = mapped_column(String(60), default="")
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    at: Mapped[datetime] = mapped_column(default=now)
