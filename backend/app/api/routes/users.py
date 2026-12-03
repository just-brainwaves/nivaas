from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.errors import bad_request, conflict, not_found
from app.core.lookup import get_or_404, reject_nulls
from app.core.permissions import PERMISSIONS
from app.core.security import hash_password
from app.models.user import Role, User
from app.schemas.users import RoleOut, RoleUpdate, UserCreate, UserOut, UserUpdate
from app.services import audit

router = APIRouter(tags=["team"])


def _role(db: Session, key: str) -> Role:
    role = db.scalar(select(Role).where(Role.key == key))
    if not role:
        raise bad_request(f"Unknown role {key}")
    return role


@router.get("/users", response_model=list[UserOut])
def list_users(include_inactive: bool = True, db: Session = Depends(get_db), _: User = Depends(current_user)):
    query = select(User).order_by(User.is_active.desc(), User.name)
    if not include_inactive:
        query = query.where(User.is_active)
    return db.scalars(query).unique().all()


@router.post("/users", response_model=UserOut, status_code=201)
def create_user(body: UserCreate, db: Session = Depends(get_db), actor: User = Depends(require("team.manage"))):
    if db.scalar(select(User).where(func.lower(User.email) == body.email.lower())):
        raise conflict("An employee with this email already exists")
    data = body.model_dump(exclude={"password", "role_key"})
    user = User(**data, role_id=_role(db, body.role_key).id, password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    audit.record(db, actor, "create", "user", user.id, name=user.name)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, body: UserUpdate, db: Session = Depends(get_db), actor: User = Depends(require("team.manage"))):
    user = get_or_404(db, User, user_id, "Employee")
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(User, changes)
    if "email" in changes and db.scalar(select(User).where(func.lower(User.email) == changes["email"].lower(), User.id != user.id)):
        raise conflict("An employee with this email already exists")
    if changes.get("role_key"):
        user.role_id = _role(db, changes.pop("role_key")).id
    changes.pop("role_key", None)
    if changes.get("password"):
        user.password_hash = hash_password(changes["password"])
    changes.pop("password", None)
    if changes.get("is_active") is False and user.id == actor.id:
        raise bad_request("You cannot deactivate your own account")
    for key, value in changes.items():
        setattr(user, key, value)
    audit.record(db, actor, "update", "user", user.id, **changes)
    db.commit()
    db.refresh(user)
    return user


@router.get("/roles", response_model=list[RoleOut])
def list_roles(db: Session = Depends(get_db), _: User = Depends(current_user)):
    return db.scalars(select(Role).order_by(Role.id)).all()


@router.get("/permissions")
def list_permissions(_: User = Depends(current_user)):
    return [{"key": key, "label": label} for key, label in PERMISSIONS.items()]


@router.put("/roles/{role_id}", response_model=RoleOut)
def update_role(role_id: int, body: RoleUpdate, db: Session = Depends(get_db), actor: User = Depends(require("team.manage"))):
    role = db.get(Role, role_id)
    if not role:
        raise not_found("Role")
    if role.key == "owner":
        raise bad_request("The owner role always keeps full access")
    role.permissions = [perm for perm in body.permissions if perm in PERMISSIONS]
    audit.record(db, actor, "update", "role", role.id, permissions=role.permissions)
    db.commit()
    return role
