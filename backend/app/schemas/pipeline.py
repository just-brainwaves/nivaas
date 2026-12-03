from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import ContactBrief, Schema, UserBrief


class LeadIn(BaseModel):
    contact_id: int
    requirement_id: int | None = None
    stage: str = "new"
    priority: str = "warm"
    source: str = "walk_in"
    assigned_to_id: int | None = None
    next_followup_at: datetime | None = None


class LeadPatch(BaseModel):
    stage: str | None = None
    priority: str | None = Field(default=None, pattern="^(hot|warm|cold)$")
    source: str | None = None
    requirement_id: int | None = None
    assigned_to_id: int | None = None
    lost_reason: str | None = None
    next_followup_at: datetime | None = None


class LeadOut(Schema):
    id: int
    contact: ContactBrief
    requirement_id: int | None = None
    stage: str
    priority: str
    source: str
    assigned_to: UserBrief | None = None
    lost_reason: str
    next_followup_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ActivityIn(BaseModel):
    contact_id: int
    lead_id: int | None = None
    property_id: int | None = None
    kind: str = "note"
    summary: str = Field(min_length=1)


class ActivityPatch(BaseModel):
    kind: str | None = Field(default=None, pattern="^(call|meeting|note)$")
    summary: str | None = Field(default=None, min_length=1)


class ActivityOut(Schema):
    id: int
    contact_id: int | None = None
    lead_id: int | None = None
    property_id: int | None = None
    kind: str
    summary: str
    at: datetime
    user: UserBrief | None = None


class FollowUpIn(BaseModel):
    contact_id: int
    lead_id: int | None = None
    user_id: int | None = None
    due_at: datetime
    channel: str = "call"
    note: str = ""


class FollowUpPatch(BaseModel):
    status: str | None = Field(default=None, pattern="^(pending|done|missed)$")
    outcome: str | None = None
    due_at: datetime | None = None
    channel: str | None = None
    note: str | None = None
    user_id: int | None = None


class FollowUpOut(Schema):
    id: int
    lead_id: int | None = None
    contact: ContactBrief
    user: UserBrief
    due_at: datetime
    channel: str
    note: str
    status: str
    outcome: str
    completed_at: datetime | None = None
