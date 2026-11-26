"""Row level visibility.

Owners see everything. Managers see their own work plus their team.
Everyone else sees only what is assigned to them.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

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
