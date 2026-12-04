from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, model_validator

from app.core.validators import Area, Count, Money, Pincode, Text

from app.schemas.common import CategoryBrief, ContactBrief, LocalityBrief, Schema, UserBrief


class PropertyBase(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    description: str = ""
    category_id: int
    transaction: str = Field(default="sale", pattern="^(sale|rent|lease)$")
    source: str = "owner"
    owner_id: int | None = None
    partner_id: int | None = None
    bhk: int | None = None
    bathrooms: int | None = None
    balconies: int | None = None
    carpet_area: float | None = None
    builtup_area: float | None = None
    super_area: float | None = None
    plot_area: float | None = None
    floor: int | None = None
    total_floors: int | None = None
    furnishing: str = "unfurnished"
    parking: int = 0
    lift: bool = False
    amenities: list[str] = []
    age_years: int | None = None
    construction: str = "ready"
    facing: str = ""
    road_width_ft: int | None = None
    asking_price: float = 0
    expected_price: float | None = None
    floor_price: float | None = None
    rent: float | None = None
    deposit: float | None = None
    maintenance: float | None = None
    brokerage_terms: str = ""
    city_id: int | None = None
    locality_id: int
    society: str = ""
    address: str = ""
    pincode: str = ""
    lat: float | None = None
    lng: float | None = None
    landmarks: str = ""
    status: str = "available"
    images: list[str] = []


class PropertyIn(PropertyBase):
    title: Text = Field(min_length=3, max_length=160)
    description: str = Field(default="", max_length=6000)
    bhk: Annotated[int, Field(ge=1, le=10)] | None = None
    bathrooms: Annotated[int, Field(ge=0, le=20)] | None = None
    balconies: Annotated[int, Field(ge=0, le=20)] | None = None
    carpet_area: Area | None = None
    builtup_area: Area | None = None
    super_area: Area | None = None
    plot_area: Area | None = None
    floor: Annotated[int, Field(ge=-3, le=200)] | None = None
    total_floors: Annotated[int, Field(ge=0, le=200)] | None = None
    furnishing: str = Field(default="unfurnished", pattern="^(unfurnished|semi_furnished|furnished)$")
    parking: Count = 0
    age_years: Annotated[int, Field(ge=0, le=150)] | None = None
    construction: str = Field(default="ready", pattern="^(ready|under_construction)$")
    road_width_ft: Annotated[int, Field(ge=0, le=500)] | None = None
    asking_price: Money = 0
    expected_price: Money | None = None
    floor_price: Money | None = None
    rent: Money | None = None
    deposit: Money | None = None
    maintenance: Money | None = None
    society: Text = Field(default="", max_length=160)
    address: Text = Field(default="", max_length=300)
    pincode: Pincode = ""
    lat: Annotated[float, Field(ge=-90, le=90)] | None = None
    lng: Annotated[float, Field(ge=-180, le=180)] | None = None
    status: str = Field(default="available", pattern="^(available|on_hold|negotiation|sold|rented|inactive|expired)$")

    @model_validator(mode="after")
    def _consistent(self):
        check_property(self.model_dump())
        return self


def check_property(p: dict) -> None:
    """Rules that span several fields. Also run after a partial update is merged."""
    floor, total = p.get("floor"), p.get("total_floors")
    if floor is not None and total is not None and total > 0 and floor > total:
        raise ValueError("Floor cannot be higher than the total floors in the building")
    if p.get("transaction") == "sale":
        if not p.get("asking_price"):
            raise ValueError("Enter the asking price for a sale listing")
        floor_price, asking = p.get("floor_price"), p.get("asking_price") or 0
        if floor_price and floor_price > asking:
            raise ValueError("Floor price cannot be more than the asking price")
    elif not p.get("rent"):
        raise ValueError("Enter the monthly rent for a rent or lease listing")


class PropertyPatch(BaseModel):
    """Partial update. Only the fields sent are changed."""

    model_config = {"extra": "allow"}


class PropertyOut(PropertyBase, Schema):
    id: int
    code: str
    category: CategoryBrief
    locality: LocalityBrief
    owner: ContactBrief | None = None
    added_by: UserBrief
    city_id: int
    reconfirmed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    match_count: int | None = None
    seller_hidden: bool = False


class HistoryOut(Schema):
    id: int
    field: str
    old_value: str
    new_value: str
    at: datetime


class StatusIn(BaseModel):
    status: str = Field(pattern="^(available|on_hold|negotiation|sold|rented|inactive|expired)$")
