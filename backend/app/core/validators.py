"""Input rules shared by every schema, tuned for an Indian brokerage."""

import re

PHONE_HINT = "Enter a 10 digit Indian mobile number starting with 6, 7, 8 or 9"
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")


def mobile(raw: str | None, required: bool = True) -> str:
    """Accepts +91, 0 and spaces, stores exactly 10 digits."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not digits:
        if required:
            raise ValueError(PHONE_HINT)
        return ""
    if len(digits) != 10 or digits[0] not in "6789":
        raise ValueError(PHONE_HINT)
    return digits


def email(raw: str | None, required: bool = False) -> str:
    value = (raw or "").strip().lower()
    if not value:
        if required:
            raise ValueError("Email is required")
        return ""
    if not EMAIL_RE.match(value) or len(value) > 120:
        raise ValueError("Enter a valid email address")
    return value


def pincode(raw: str | None) -> str:
    value = re.sub(r"\s", "", raw or "")
    if value and not re.fullmatch(r"[1-9]\d{5}", value):
        raise ValueError("PIN code must be 6 digits")
    return value


def text(raw: str | None) -> str:
    return re.sub(r"[ \t]+", " ", (raw or "")).strip()


def ordered(low, high, what: str) -> None:
    if low is not None and high is not None and low > high:
        raise ValueError(f"Minimum {what} cannot be more than maximum {what}")


# Annotated types. Field metadata carries the validator, so partial updates
# through lookup.validate_partial enforce exactly the same rules.
from typing import Annotated  # noqa: E402

from pydantic import AfterValidator, BeforeValidator, Field  # noqa: E402

Mobile = Annotated[str, BeforeValidator(lambda v: mobile(v, True))]
OptionalMobile = Annotated[str, BeforeValidator(lambda v: mobile(v, False))]
Email = Annotated[str, BeforeValidator(lambda v: email(v, False))]
RequiredEmail = Annotated[str, BeforeValidator(lambda v: email(v, True))]
Pincode = Annotated[str, BeforeValidator(pincode)]
Text = Annotated[str, AfterValidator(text)]
Money = Annotated[float, Field(ge=0, le=1_000_000_000_000)]
Area = Annotated[float, Field(gt=0, le=10_000_000)]
Count = Annotated[int, Field(ge=0, le=200)]
Percent = Annotated[float, Field(ge=0, le=100)]


def _future(value):
    from datetime import timedelta

    from app.core.clock import now

    if value is None:
        return value
    from app.core.clock import _zone

    moment = value.astimezone(_zone).replace(tzinfo=None) if value.tzinfo else value
    if moment < now() - timedelta(minutes=10):
        raise ValueError("Pick a time that has not passed yet")
    return value


from datetime import datetime as _dt  # noqa: E402

Future = Annotated[_dt, AfterValidator(_future)]


def ensure_future(value, current=None) -> None:
    """For edits: a time that did not change may be in the past, a new one may not."""
    from app.core.errors import bad_request

    if value is None:
        return
    if current is not None and value.replace(second=0, microsecond=0, tzinfo=None) == current.replace(second=0, microsecond=0):
        return
    try:
        _future(value)
    except ValueError as error:
        raise bad_request(str(error)) from error
