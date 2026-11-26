from datetime import datetime

from pydantic import BaseModel, Field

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
    pass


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


class HistoryOut(Schema):
    id: int
    field: str
    old_value: str
    new_value: str
    at: datetime


class StatusIn(BaseModel):
    status: str = Field(pattern="^(available|on_hold|negotiation|sold|rented|inactive|expired)$")
