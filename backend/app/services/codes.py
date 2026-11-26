"""Human friendly record codes such as PR-0042 or DL-0031."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

PREFIXES = {"property": "PR", "contact": "CT", "deal": "DL"}


def next_code(db: Session, model, kind: str) -> str:
    """Continue from the highest code on record, whatever order rows were created in."""
    latest = db.scalar(
        select(model.code).order_by(func.length(model.code).desc(), model.code.desc()).limit(1)
    )
    number = int(latest.split("-")[1]) if latest else 0
    return f"{PREFIXES[kind]}-{number + 1:04d}"
