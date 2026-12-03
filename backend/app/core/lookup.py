from typing import Annotated, TypeVar

from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, TypeAdapter, ValidationError
from sqlalchemy.orm import Session

from app.core.errors import bad_request, not_found

M = TypeVar("M")


def get_or_404(db: Session, model: type[M], record_id: int, label: str) -> M:
    record = db.get(model, record_id)
    if record is None:
        raise not_found(label)
    return record


def apply_changes(record, changes: dict, allowed: set[str]) -> dict:
    """Set only known fields and return what actually changed."""
    applied = {}
    for key, value in changes.items():
        if key in allowed and getattr(record, key) != value:
            setattr(record, key, value)
            applied[key] = value
    return applied


def validate_partial(schema: type[BaseModel], changes: dict) -> dict:
    """Check only the fields that were sent, using the same rules as creation."""
    clean = {}
    for key, value in changes.items():
        field = schema.model_fields.get(key)
        if field is None:
            continue
        rule = field.annotation
        for extra in field.metadata:
            rule = Annotated[rule, extra]
        try:
            clean[key] = TypeAdapter(rule).validate_python(value)
        except ValidationError as error:
            raise RequestValidationError([
                {**item, "loc": ("body", key, *item["loc"]), "msg": f"{key.replace('_', ' ').capitalize()}: {item['msg']}"}
                for item in error.errors(include_url=False, include_context=False)
            ]) from error
    return clean


def reject_nulls(model, changes: dict) -> None:
    """A partial update may clear optional columns only."""
    columns = model.__table__.columns
    for key, value in changes.items():
        if value is None and key in columns and not columns[key].nullable:
            raise bad_request(f"{key.replace('_', ' ').capitalize()} cannot be empty")
