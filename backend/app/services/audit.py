from sqlalchemy.orm import Session

from app.models.system import AuditLog
from app.models.user import User


def record(
    db: Session,
    user: User | None,
    action: str,
    entity: str,
    entity_id: int | None = None,
    via: str = "app",
    **detail,
) -> None:
    db.add(AuditLog(
        user_id=user.id if user else None,
        action=action,
        entity=entity,
        entity_id=entity_id,
        detail={key: str(value) for key, value in detail.items()},
        via=via,
    ))
