from datetime import datetime

from pydantic import BaseModel, Field

from app.core.validators import OptionalMobile, RequiredEmail, Text
from app.schemas.common import Schema, UserBrief


class RoleOut(Schema):
    id: int
    key: str
    name: str
    description: str
    permissions: list[str]


class RoleUpdate(BaseModel):
    permissions: list[str]


class UserOut(Schema):
    id: int
    name: str
    email: str
    phone: str
    title: str
    role: RoleOut
    manager: UserBrief | None = None
    is_active: bool
    accent: str
    monthly_target: int
    last_login_at: datetime | None = None
    created_at: datetime


class UserCreate(BaseModel):
    name: Text = Field(min_length=2, max_length=120)
    email: RequiredEmail
    phone: OptionalMobile = ""
    title: Text = Field(default="", max_length=80)
    role_key: str = "sales"
    manager_id: int | None = None
    password: str = Field(min_length=6, max_length=128)
    accent: str = Field(default="#6d5dfc", pattern="^#[0-9a-fA-F]{6}$")
    monthly_target: int = Field(default=3, ge=0, le=100)


class UserUpdate(BaseModel):
    name: Text | None = Field(default=None, min_length=2, max_length=120)
    email: RequiredEmail | None = None
    phone: OptionalMobile | None = None
    title: Text | None = Field(default=None, max_length=80)
    role_key: str | None = None
    manager_id: int | None = None
    accent: str | None = Field(default=None, pattern="^#[0-9a-fA-F]{6}$")
    monthly_target: int | None = Field(default=None, ge=0, le=100)
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)


class ProfileUpdate(BaseModel):
    """What anyone may change about themselves. Role, target and manager stay with the owner."""

    name: Text | None = Field(default=None, min_length=2, max_length=120)
    phone: OptionalMobile | None = None
    title: Text | None = Field(default=None, max_length=80)
    accent: str | None = Field(default=None, pattern="^#[0-9a-fA-F]{6}$")
    current_password: str | None = None
    new_password: str | None = Field(default=None, min_length=6)


class LoginIn(BaseModel):
    email: str
    password: str


class MeOut(Schema):
    id: int
    name: str
    email: str
    phone: str = ""
    title: str
    accent: str
    role: RoleOut


class TokenOut(BaseModel):
    token: str
    user: MeOut
