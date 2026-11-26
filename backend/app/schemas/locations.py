from pydantic import BaseModel, Field

from app.schemas.common import Schema


class CityOut(Schema):
    id: int
    name: str
    state: str
    is_default: bool
    is_active: bool
    lat: float | None = None
    lng: float | None = None


class CityIn(BaseModel):
    name: str = Field(min_length=2)
    state: str = "Gujarat"
    lat: float | None = None
    lng: float | None = None


class LocalityOut(Schema):
    id: int
    city_id: int
    parent_id: int | None = None
    name: str
    zone: str
    pincode: str
    lat: float | None = None
    lng: float | None = None
    aliases: list[str] = []
    is_active: bool
    neighbor_ids: list[int] = []


class LocalityIn(BaseModel):
    city_id: int
    parent_id: int | None = None
    name: str = Field(min_length=2, max_length=100)
    zone: str = "Central"
    pincode: str = ""
    lat: float | None = None
    lng: float | None = None
    aliases: list[str] = []
    is_active: bool = True


class NeighborsIn(BaseModel):
    neighbor_ids: list[int]


class MergeIn(BaseModel):
    source_id: int
    target_id: int


class CategoryOut(Schema):
    id: int
    name: str
    group: str
    has_bhk: bool
    is_active: bool


class CategoryIn(BaseModel):
    name: str = Field(min_length=2)
    group: str = "residential"
    has_bhk: bool = True
    is_active: bool = True
