from datetime import datetime
from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict

T = TypeVar("T")


class Schema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page(Schema, Generic[T]):
    items: list[T]
    total: int


class UserBrief(Schema):
    id: int
    name: str
    accent: str
    title: str = ""


class ContactBrief(Schema):
    id: int
    code: str
    name: str
    phone: str
    priority: str = "warm"


class CategoryBrief(Schema):
    id: int
    name: str
    group: str


class LocalityBrief(Schema):
    id: int
    name: str
    zone: str


class Stamp(Schema):
    created_at: datetime
    updated_at: datetime
