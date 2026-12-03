"""Row level visibility.

Owners see everything. Managers see their own work plus their team.
Everyone else sees only what is assigned to them.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import forbidden, not_found
from app.models.user import User


def visible_user_ids(db: Session, user: User) -> list[int] | None:
    if user.can("contacts.view_all"):
        return None
    if user.role.key == "manager":
        team = db.scalars(select(User.id).where(User.manager_id == user.id)).all()
        return [user.id, *team]
    return [user.id]


def apply_scope(query, column, db: Session, user: User):
    ids = visible_user_ids(db, user)
    return query if ids is None else query.where(column.in_(ids))


def can_touch(db: Session, user: User, owner_id: int | None) -> bool:
    ids = visible_user_ids(db, user)
    return ids is None or owner_id in ids


def check_assignee(db: Session, user: User, new_id: int | None, current_id: int | None) -> None:
    """Handing work to someone else needs the assign permission and a real, active person."""
    if new_id is None or new_id == current_id:
        return
    if new_id != user.id and not user.can("leads.assign"):
        raise forbidden("Only managers can reassign work")
    target = db.get(User, new_id)
    if not target or not target.is_active:
        raise not_found("Employee")
