"""Two way matching service.

Buyer to property: run when a buyer profile is opened or a requirement changes.
Property to buyer: run when a property is added or its key fields change.
Results are stored so employees can shortlist, dismiss and share them.
"""

from collections import defaultdict
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.contact import Contact, Requirement
from app.models.location import LocalityLink
from app.models.matching import PropertyMatch
from app.models.property import Property
from app.services import notify, settings_store
from app.services.matching.config import MatchConfig
from app.services.matching.scoring import UNAVAILABLE, MatchResult, score_pair


@dataclass
class Scored:
    requirement: Requirement
    property: Property
    result: MatchResult
    state: str = "suggested"


def load_config(db: Session) -> MatchConfig:
    return MatchConfig.from_settings(settings_store.get(db, "matching"))


def load_neighbors(db: Session) -> dict[int, set[int]]:
    graph: dict[int, set[int]] = defaultdict(set)
    for link in db.scalars(select(LocalityLink)):
        graph[link.locality_id].add(link.neighbor_id)
    return graph


def _nearby(req: Requirement, graph: dict[int, set[int]]) -> set[int]:
    near: set[int] = set()
    for locality_id in req.locality_ids or []:
        near |= graph.get(locality_id, set())
    return near - set(req.locality_ids or [])


def _states(db: Session, req_ids: list[int], prop_ids: list[int]) -> dict[tuple[int, int], PropertyMatch]:
    rows = db.scalars(select(PropertyMatch).where(
        PropertyMatch.requirement_id.in_(req_ids), PropertyMatch.property_id.in_(prop_ids),
    ))
    return {(row.requirement_id, row.property_id): row for row in rows}


def _persist(db: Session, scored: list[Scored]) -> list[Scored]:
    if not scored:
        return scored
    existing = _states(db, list({s.requirement.id for s in scored}), list({s.property.id for s in scored}))
    for item in scored:
        row = existing.get((item.requirement.id, item.property.id))
        if row:
            row.score, row.tier, row.breakdown = item.result.score, item.result.tier, item.result.breakdown
            item.state = row.state
        else:
            db.add(PropertyMatch(
                requirement_id=item.requirement.id, property_id=item.property.id,
                score=item.result.score, tier=item.result.tier, breakdown=item.result.breakdown,
            ))
    db.flush()
    return scored


def for_requirement(db: Session, req: Requirement, include_dismissed: bool = False) -> list[Scored]:
    cfg, graph = load_config(db), load_neighbors(db)
    nearby = _nearby(req, graph)
    query = select(Property).where(Property.status.not_in(UNAVAILABLE))
    if "transaction" in (req.must_have or []):
        query = query.where(Property.transaction == req.transaction)
    scored = [
        Scored(req, prop, result)
        for prop in db.scalars(query).unique()
        if (result := score_pair(req, prop, nearby, cfg)).is_match
    ]
    scored = _persist(db, scored)
    if not include_dismissed:
        scored = [item for item in scored if item.state != "dismissed"]
    return sorted(scored, key=lambda item: item.result.score, reverse=True)


def for_property(db: Session, prop: Property, include_dismissed: bool = False) -> list[Scored]:
    cfg, graph = load_config(db), load_neighbors(db)
    query = (
        select(Requirement).join(Contact)
        .where(Requirement.is_active, Contact.status.not_in(["lost", "inactive", "converted"]))
    )
    scored = [
        Scored(req, prop, result)
        for req in db.scalars(query).unique()
        if (result := score_pair(req, prop, _nearby(req, graph), cfg)).is_match
    ]
    scored = _persist(db, scored)
    if not include_dismissed:
        scored = [item for item in scored if item.state != "dismissed"]
    return sorted(scored, key=lambda item: item.result.score, reverse=True)


def announce_new_property(db: Session, prop: Property) -> int:
    """Tell each buyer's owner when a strong new match appears."""
    strong = [item for item in for_property(db, prop) if item.result.tier in ("excellent", "good")]
    for item in strong:
        buyer = item.requirement.contact
        notify.push(
            db, buyer.assigned_to_id,
            title=f"New match for {buyer.name}",
            body=f"{prop.title} scores {item.result.score:.0f}%",
            link=f"/buyers/{buyer.id}",
            kind="match",
        )
    return len(strong)


def set_state(db: Session, requirement_id: int, property_id: int, state: str) -> PropertyMatch | None:
    row = db.scalar(select(PropertyMatch).where(
        PropertyMatch.requirement_id == requirement_id, PropertyMatch.property_id == property_id,
    ))
    if row:
        row.state = state
    return row
