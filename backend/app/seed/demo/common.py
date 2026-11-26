"""Shared randomness and vocabulary for the demo business."""

import random
from datetime import datetime, timedelta

from app.core.clock import now

rng = random.Random(2026)

FIRST = [
    "Aarav", "Vivaan", "Reyansh", "Dhruv", "Kunal", "Nirav", "Jay", "Parth", "Chirag", "Hardik", "Ketan", "Bhavin",
    "Mihir", "Tejas", "Yash", "Rahul", "Vikram", "Sanjay", "Hemant", "Jignesh", "Ananya", "Diya", "Isha", "Krupa",
    "Nidhi", "Pooja", "Riya", "Shruti", "Tanvi", "Urvi", "Vidhi", "Hetal", "Jinal", "Komal", "Megha", "Payal",
]
LAST = [
    "Patel", "Shah", "Desai", "Joshi", "Mehta", "Trivedi", "Parikh", "Bhatt", "Pandya", "Vyas", "Amin", "Chauhan",
    "Solanki", "Rana", "Dave", "Thakkar", "Modi", "Soni", "Rathod", "Kapadia", "Sheth", "Gajjar", "Panchal", "Raval",
]
SOCIETIES = [
    "Shaligram Heights", "Vrundavan Residency", "Shreeji Elegance", "Aangan Greens", "Siddhi Paradise", "Tulsi Enclave",
    "Narmada Vihar", "Sanskruti Avenue", "Riverside Crest", "Gokul Dham", "Pushpak Towers", "Samanvay Signature",
    "Nilkanth Orchid", "Swagat Serenity", "Aakruti Homes", "Kanha Kutir", "Ashirwad Palms", "Prakruti Vatika",
    "Shubh Labh Plaza", "Maruti Arcade", "Ganesh Corporate Park", "Utsav Business Hub",
]
AMENITIES = ["Gym", "Clubhouse", "Swimming pool", "Garden", "Security", "Power backup", "Kids play area", "Lift", "CCTV", "Jogging track"]
SOURCES = ["walk_in", "referral", "property_portal", "whatsapp", "social_media", "website", "hoarding", "channel_partner"]
SOURCE_WEIGHTS = [14, 18, 22, 16, 12, 8, 4, 6]

_used_phones: set[str] = set()


def name() -> str:
    return f"{rng.choice(FIRST)} {rng.choice(LAST)}"


def phone() -> str:
    while True:
        number = f"9{rng.choice('789')}{rng.randint(10_000_000, 99_999_999)}"
        if number not in _used_phones:
            _used_phones.add(number)
            return number


def past(days_max: int, days_min: int = 0) -> datetime:
    """A moment in the past, skewed towards recent days so growth looks natural."""
    span = days_max - days_min
    offset = days_min + int(span * (rng.random() ** 1.35))
    return (now() - timedelta(days=offset, hours=rng.randint(0, 9), minutes=rng.choice([0, 15, 30, 45]))).replace(second=0)


def work_hour(moment: datetime) -> datetime:
    return moment.replace(hour=rng.randint(10, 18), minute=rng.choice([0, 30]), second=0)


def round_to(value: float, step: float) -> float:
    return round(value / step) * step
