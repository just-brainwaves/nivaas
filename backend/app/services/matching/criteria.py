"""Each criterion returns a score between 0 and 1 plus a plain language note."""

from dataclasses import asdict, dataclass

from app.models.contact import Requirement
from app.models.property import Property
from app.services.matching.config import MatchConfig


@dataclass
class Criterion:
    key: str
    label: str
    score: float
    note: str

    def as_dict(self) -> dict:
        status = "match" if self.score >= 0.95 else "partial" if self.score > 0 else "miss"
        return {**asdict(self), "score": round(self.score, 2), "status": status}


def _lakh(value: float) -> str:
    if value >= 1e7:
        return f"₹{value / 1e7:.2f} Cr"
    if value >= 1e5:
        return f"₹{value / 1e5:.1f} L"
    return f"₹{value:,.0f}"


def locality(req: Requirement, prop: Property, nearby: set[int], cfg: MatchConfig) -> Criterion:
    wanted = set(req.locality_ids or [])
    if not wanted:
        return Criterion("locality", "Location", 1, "Open to any area")
    if prop.locality_id in wanted:
        return Criterion("locality", "Location", 1, f"In preferred area {prop.locality.name}")
    if prop.locality_id in nearby:
        return Criterion("locality", "Location", cfg.nearby_credit, f"{prop.locality.name} is close to a preferred area")
    return Criterion("locality", "Location", 0, f"{prop.locality.name} is outside preferred areas")


def budget(req: Requirement, prop: Property, cfg: MatchConfig) -> Criterion:
    price = prop.effective_price
    low, high = req.budget_min or 0, req.budget_max
    if not high:
        return Criterion("budget", "Budget", 1, "No budget ceiling given")
    if low <= price <= high:
        return Criterion("budget", "Budget", 1, f"{_lakh(price)} fits {_lakh(low)} to {_lakh(high)}")
    if price < low:
        return Criterion("budget", "Budget", 0.8, f"{_lakh(price)} is below the planned budget")
    stretch = (price - high) / high
    if stretch <= cfg.budget_flex:
        score = 1 - 0.5 * (stretch / cfg.budget_flex if cfg.budget_flex else 1)
        return Criterion("budget", "Budget", score, f"{_lakh(price)} stretches budget by {stretch:.0%}")
    return Criterion("budget", "Budget", 0, f"{_lakh(price)} is {stretch:.0%} over budget")


def configuration(req: Requirement, prop: Property) -> Criterion:
    if req.category_id and req.category_id != prop.category_id:
        return Criterion("config", "Configuration", 0, f"Listed as {prop.category.name}")
    if not (req.bhk_min or req.bhk_max) or prop.bhk is None:
        return Criterion("config", "Configuration", 1, f"{prop.category.name} as wanted")
    low, high = req.bhk_min or 0, req.bhk_max or 99
    if low <= prop.bhk <= high:
        return Criterion("config", "Configuration", 1, f"{prop.bhk} BHK fits")
    gap = min(abs(prop.bhk - low), abs(prop.bhk - high))
    score = 0.5 if gap == 1 else 0
    return Criterion("config", "Configuration", score, f"{prop.bhk} BHK against {low} to {high} BHK wanted")


def area(req: Requirement, prop: Property) -> Criterion:
    size = prop.area
    if not (req.area_min or req.area_max) or not size:
        return Criterion("area", "Area", 1, "No area constraint")
    low, high = req.area_min or 0, req.area_max or 1e9
    if low <= size <= high:
        return Criterion("area", "Area", 1, f"{size:.0f} sq ft fits")
    edge = low if size < low else high
    drift = abs(size - edge) / max(edge, 1)
    score = 0.6 if drift <= 0.1 else 0.3 if drift <= 0.2 else 0
    return Criterion("area", "Area", score, f"{size:.0f} sq ft is {drift:.0%} off range")


def parking(req: Requirement, prop: Property) -> Criterion:
    if not req.parking_required:
        return Criterion("parking", "Parking", 1, "Parking not required")
    if prop.parking > 0:
        return Criterion("parking", "Parking", 1, f"{prop.parking} parking available")
    return Criterion("parking", "Parking", 0, "No parking available")


def preferences(req: Requirement, prop: Property) -> Criterion:
    checks: list[float] = []
    notes: list[str] = []
    if req.furnishing not in ("", "any"):
        hit = req.furnishing == prop.furnishing
        checks.append(1 if hit else 0.3)
        notes.append(f"{prop.furnishing.replace('_', ' ')}")
    if req.amenities:
        overlap = len(set(req.amenities) & set(prop.amenities or [])) / len(req.amenities)
        checks.append(overlap)
        notes.append(f"{overlap:.0%} amenities")
    if req.floor_pref == "low" and prop.floor is not None:
        checks.append(1 if prop.floor <= 4 else 0.4)
    if req.floor_pref == "high" and prop.floor is not None:
        checks.append(1 if prop.floor >= 5 else 0.4)
    if not checks:
        return Criterion("other", "Preferences", 1, "No extra preferences")
    return Criterion("other", "Preferences", sum(checks) / len(checks), ", ".join(notes) or "Floor preference")
