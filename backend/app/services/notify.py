from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.system import Notification
from app.models.user import Role, User


def push(db: Session, user_id: int | None, title: str, body: str = "", link: str = "", kind: str = "info") -> None:
    if user_id:
        db.add(Notification(user_id=user_id, title=title, body=body, link=link, kind=kind))


def push_owners(db: Session, title: str, body: str = "", link: str = "", kind: str = "info") -> None:
    owners = db.scalars(select(User.id).join(Role).where(Role.key == "owner", User.is_active)).all()
    for owner_id in owners:
        push(db, owner_id, title, body, link, kind)
