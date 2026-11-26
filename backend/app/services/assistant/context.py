from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from app.core.clock import month_start, now, shift_months, today
from app.models.user import User


@dataclass
class ToolContext:
    db: Session
    user: User
    allowed: list[int] | None


@dataclass
class ToolResult:
    facts: dict
    records: list[dict] = field(default_factory=list)
    source: str = ""
    chart: dict | None = None
    action: dict | None = None
    missing: str | None = None


def period_range(period: str | None, default: str = "this_month") -> tuple[datetime, datetime, str]:
    period = period or default
    start_of_day = datetime.combine(today(), datetime.min.time())
    if period == "today":
        return start_of_day, start_of_day + timedelta(days=1), period
    if period == "tomorrow":
        return start_of_day + timedelta(days=1), start_of_day + timedelta(days=2), period
    if period == "this_week":
        monday = start_of_day - timedelta(days=today().weekday())
        return monday, monday + timedelta(days=7), period
    first = month_start(today())
    if period == "last_month":
        previous = shift_months(first, -1)
        return _dt(previous), _dt(first), period
    return _dt(first), now() + timedelta(seconds=1), "this_month"


def _dt(day: date) -> datetime:
    return datetime.combine(day, datetime.min.time())
