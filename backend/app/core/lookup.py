from typing import TypeVar

from sqlalchemy.orm import Session

from app.core.errors import not_found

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
