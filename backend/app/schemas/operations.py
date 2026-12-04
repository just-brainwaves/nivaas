"""Site visits, matches and deals."""

from datetime import date, datetime

from pydantic import BaseModel, Field

from app.core.validators import Future
from app.schemas.common import ContactBrief, Schema, UserBrief


class PropertyBrief(Schema):
    id: int
    code: str
    title: str
    asking_price: float
    rent: float | None = None
    transaction: str
    bhk: int | None = None
    status: str
    images: list[str] = []
    locality_id: int


class MatchOut(BaseModel):
    requirement_id: int
    requirement_label: str
    buyer: ContactBrief
    property: PropertyBrief
    locality: str
    score: float
    tier: str
    state: str
    breakdown: list[dict]


class MatchStateIn(BaseModel):
    requirement_id: int
    property_id: int
    state: str = Field(pattern="^(suggested|shortlisted|dismissed|shared)$")


class VisitIn(BaseModel):
    contact_id: int
    property_id: int
    user_id: int | None = None
    lead_id: int | None = None
    scheduled_at: Future
    meeting_point: str = Field(default="", max_length=200)


class VisitPatch(BaseModel):
    status: str | None = None
    property_id: int | None = None
    user_id: int | None = None
    meeting_point: str | None = Field(default=None, max_length=200)
    scheduled_at: datetime | None = None  # checked in the route, only when it actually moves
    interest: int | None = Field(default=None, ge=1, le=5)
    feedback: str | None = None
    objections: str | None = None
    next_action: str | None = None
    followup_at: Future | None = None


class CheckInIn(BaseModel):
    lat: float | None = None
    lng: float | None = None


class VisitOut(Schema):
    id: int
    contact: ContactBrief
    property: PropertyBrief
    user: UserBrief
    lead_id: int | None = None
    scheduled_at: datetime
    meeting_point: str
    status: str
    interest: int | None = None
    feedback: str
    objections: str
    next_action: str
    checked_in_at: datetime | None = None


class DealIn(BaseModel):
    buyer_id: int
    property_id: int
    seller_id: int | None = None
    partner_id: int | None = None
    user_id: int | None = None
    stage: str = "interested"
    asking_price: float | None = Field(default=None, ge=0)
    expected_close: date | None = None
    brokerage_mode: str = Field(default="percent", pattern="^(percent|fixed)$")
    brokerage_value: float = Field(default=1.0, ge=0)
    partner_share_pct: float = Field(default=0, ge=0, le=100)
    incentive_pct: float = Field(default=10, ge=0, le=100)
    notes: str = ""


class DealPatch(BaseModel):
    stage: str | None = None
    buyer_id: int | None = None
    property_id: int | None = None
    seller_id: int | None = None
    partner_id: int | None = None
    user_id: int | None = None
    asking_price: float | None = Field(default=None, ge=0)
    final_amount: float | None = Field(default=None, ge=0)
    token_amount: float | None = Field(default=None, ge=0)
    booking_amount: float | None = Field(default=None, ge=0)
    expected_close: date | None = None
    brokerage_mode: str | None = Field(default=None, pattern="^(percent|fixed)$")
    brokerage_value: float | None = Field(default=None, ge=0)
    partner_share_pct: float | None = Field(default=None, ge=0, le=100)
    incentive_pct: float | None = Field(default=None, ge=0, le=100)
    lost_reason: str | None = None
    notes: str | None = None


class OfferIn(BaseModel):
    party: str = Field(pattern="^(buyer|seller)$")
    amount: float = Field(gt=0)
    note: str = ""


class OfferPatch(BaseModel):
    party: str | None = Field(default=None, pattern="^(buyer|seller)$")
    amount: float | None = Field(default=None, gt=0)
    note: str | None = None


class OfferOut(Schema):
    id: int
    party: str
    amount: float
    note: str
    at: datetime


class PaymentIn(BaseModel):
    kind: str = Field(default="brokerage", pattern="^(brokerage|partner|incentive)$")
    amount: float = Field(gt=0)
    received_on: date
    mode: str = "bank"
    reference: str = ""


class PaymentPatch(BaseModel):
    kind: str | None = Field(default=None, pattern="^(brokerage|partner|incentive)$")
    amount: float | None = Field(default=None, gt=0)
    received_on: date | None = None
    mode: str | None = None
    reference: str | None = None


class PaymentOut(Schema):
    id: int
    deal_id: int
    kind: str
    amount: float
    received_on: date
    mode: str
    reference: str


class DealOut(Schema):
    id: int
    code: str
    buyer: ContactBrief
    seller: ContactBrief | None = None
    partner: ContactBrief | None = None
    property: PropertyBrief
    user: UserBrief
    stage: str
    asking_price: float
    final_amount: float | None = None
    token_amount: float | None = None
    booking_amount: float | None = None
    expected_close: date | None = None
    closed_at: datetime | None = None
    lost_reason: str
    brokerage_mode: str
    brokerage_value: float
    partner_share_pct: float
    incentive_pct: float
    notes: str
    created_at: datetime
    money: dict = {}
