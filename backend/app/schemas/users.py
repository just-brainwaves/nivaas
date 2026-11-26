from datetime import datetime

from pydantic import BaseModel, Field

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
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str = ""
    title: str = ""
    role_key: str = "sales"
    manager_id: int | None = None
    password: str = Field(min_length=6)
    accent: str = "#6d5dfc"
    monthly_target: int = 3


class UserUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    title: str | None = None
    role_key: str | None = None
    manager_id: int | None = None
    accent: str | None = None
    monthly_target: int | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=6)


class LoginIn(BaseModel):
    email: str
    password: str


class MeOut(Schema):
    id: int
    name: str
    email: str
    title: str
    accent: str
    role: RoleOut


class TokenOut(BaseModel):
    token: str
    user: MeOut
