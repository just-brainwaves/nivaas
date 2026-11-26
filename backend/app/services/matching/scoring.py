"""Transparent rule based scoring between one requirement and one property.

Hard requirements (the buyer's must haves) are checked first. A property
that breaks a must have is excluded no matter how good the rest looks.
"""

from dataclasses import dataclass, field

from app.models.contact import Requirement
from app.models.property import Property
from app.services.matching import criteria
from app.services.matching.config import MatchConfig

UNAVAILABLE = {"sold", "rented", "inactive"}


@dataclass
class MatchResult:
    score: float
    tier: str | None
    breakdown: list[dict] = field(default_factory=list)
    blocked: str | None = None

    @property
    def is_match(self) -> bool:
        return self.blocked is None and self.tier is not None


def _blocker(req: Requirement, prop: Property, scores: dict[str, float]) -> str | None:
    must = set(req.must_have or [])
    if prop.status in UNAVAILABLE:
        return "Property is no longer available"
    if "transaction" in must and req.transaction != prop.transaction:
        return f"Buyer wants {req.transaction}, property is for {prop.transaction}"
    if "category" in must and req.category_id and req.category_id != prop.category_id:
        return "Property type differs from the requirement"
    if "budget" in must and scores["budget"] == 0:
        return "Price is beyond the buyer's budget"
    if "locality" in must and scores["locality"] == 0:
        return "Location is outside the buyer's areas"
    if "bhk" in must and scores["config"] < 1:
        return "BHK does not fit the requirement"
    if "parking" in must and scores["parking"] == 0:
        return "Parking is required but missing"
    return None


def score_pair(req: Requirement, prop: Property, nearby: set[int], cfg: MatchConfig) -> MatchResult:
    parts = [
        criteria.locality(req, prop, nearby, cfg),
        criteria.budget(req, prop, cfg),
        criteria.configuration(req, prop),
        criteria.area(req, prop),
        criteria.parking(req, prop),
        criteria.preferences(req, prop),
    ]
    scores = {part.key: part.score for part in parts}
    total = round(sum(cfg.weights.get(part.key, 0) * part.score for part in parts) * 100, 1)
    blocked = _blocker(req, prop, scores)
    return MatchResult(
        score=total,
        tier=None if blocked else cfg.tier_for(total),
        breakdown=[part.as_dict() for part in parts],
        blocked=blocked,
    )
