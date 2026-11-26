"""Single source of time for the whole system.

Every timestamp is stored as wall clock time in the business timezone
(Vadodara runs on IST), which keeps reports and reminders intuitive.
"""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.core.config import settings

_zone = ZoneInfo(settings.timezone)


def now() -> datetime:
    return datetime.now(_zone).replace(tzinfo=None, microsecond=0)


def today() -> date:
    return now().date()


def month_start(day: date) -> date:
    return day.replace(day=1)


def shift_months(day: date, months: int) -> date:
    index = day.year * 12 + day.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def day_bounds(day: date) -> tuple[datetime, datetime]:
    start = datetime.combine(day, datetime.min.time())
    return start, start + timedelta(days=1)


def month_key(moment: datetime | date) -> str:
    return f"{moment.year}-{moment.month:02d}"
