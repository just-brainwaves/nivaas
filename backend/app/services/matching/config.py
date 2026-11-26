from dataclasses import dataclass


@dataclass(frozen=True)
class MatchConfig:
    weights: dict[str, float]
    budget_flex: float
    nearby_credit: float
    tiers: dict[str, float]

    @classmethod
    def from_settings(cls, raw: dict) -> "MatchConfig":
        weights = raw["weights"]
        total = sum(weights.values()) or 1
        return cls(
            weights={key: value / total for key, value in weights.items()},
            budget_flex=raw["budget_flex_pct"] / 100,
            nearby_credit=raw["nearby_credit"] / 100,
            tiers=raw["tiers"],
        )

    def tier_for(self, score: float) -> str | None:
        for name in ("excellent", "good", "partial"):
            if score >= self.tiers[name]:
                return name
        return None
