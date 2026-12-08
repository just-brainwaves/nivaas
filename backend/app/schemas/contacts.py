from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, model_validator

from app.core.validators import Area, Count, Email, Mobile, Money, OptionalMobile, Percent, Text, ordered

from app.schemas.common import Schema, UserBrief


class ContactBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    alt_phone: str = ""
    email: str = ""
    whatsapp: str = ""
    whatsapp_opt_in: bool = False
    address: str = ""
    company: str = ""
    source: str = "walk_in"
    is_buyer: bool = False
    is_seller: bool = False
    is_partner: bool = False
    status: str = "new"
    priority: str = Field(default="warm", pattern="^(hot|warm|cold)$")
    partner_share_pct: float | None = None
    notes: str = ""
    assigned_to_id: int | None = None


class ContactIn(ContactBase):
    name: Text = Field(min_length=2, max_length=120)
    phone: Mobile
    alt_phone: OptionalMobile = ""
    email: Email = ""
    whatsapp: OptionalMobile = ""
    address: Text = Field(default="", max_length=300)
    company: Text = Field(default="", max_length=120)
    source: str = Field(default="walk_in", pattern="^[a-z_]{2,30}$")
    partner_share_pct: Percent | None = None
    notes: str = Field(default="", max_length=4000)
    # What a new buyer is looking for, captured in the same step as their details
    requirement: "RequirementIn | None" = None

    @model_validator(mode="after")
    def _roles(self):
        if not (self.is_buyer or self.is_seller or self.is_partner):
            raise ValueError("Mark the contact as a buyer, seller or partner")
        return self


class ContactPatch(BaseModel):
    model_config = {"extra": "allow"}


class ContactOut(ContactBase, Schema):
    id: int
    code: str
    assigned_to: UserBrief | None = None
    created_at: datetime
    updated_at: datetime
    requirement_count: int = 0
    property_count: int = 0


class RequirementBase(BaseModel):
    label: str = ""
    category_id: int | None = None
    transaction: str = Field(default="sale", pattern="^(sale|rent|lease)$")
    budget_min: float | None = None
    budget_max: float | None = None
    locality_ids: list[int] = []
    bhk_min: int | None = None
    bhk_max: int | None = None
    area_min: float | None = None
    area_max: float | None = None
    furnishing: str = "any"
    parking_required: bool = False
    floor_pref: str = "any"
    amenities: list[str] = []
    must_have: list[str] = ["transaction", "budget"]
    timeline: str = "3_months"
    payment_mode: str = "loan"
    notes: str = ""
    is_active: bool = True


class RequirementIn(RequirementBase):
    label: Text = Field(default="", max_length=120)
    budget_min: Money | None = None
    budget_max: Money | None = None
    bhk_min: Annotated[int, Field(ge=1, le=10)] | None = None
    bhk_max: Annotated[int, Field(ge=1, le=10)] | None = None
    area_min: Area | None = None
    area_max: Area | None = None
    notes: str = Field(default="", max_length=4000)

    @model_validator(mode="after")
    def _ranges(self):
        ordered(self.budget_min, self.budget_max, "budget")
        ordered(self.bhk_min, self.bhk_max, "BHK")
        ordered(self.area_min, self.area_max, "area")
        return self


class RequirementOut(RequirementBase, Schema):
    id: int
    contact_id: int
    created_at: datetime


ContactIn.model_rebuild()
