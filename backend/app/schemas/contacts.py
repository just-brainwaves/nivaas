from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import Schema, UserBrief


class ContactBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=20)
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
    pass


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
    pass


class RequirementOut(RequirementBase, Schema):
    id: int
    contact_id: int
    created_at: datetime
