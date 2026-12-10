from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import Role, User

MEMBERS = [
    ("Priya Shah", "priya@nivaas.app", "manager", "Sales Manager", "#0ea5a4", 0),
    ("Rohan Patel", "rohan@nivaas.app", "sales", "Senior Sales Executive", "#f97362", 4),
    ("Kavya Desai", "kavya@nivaas.app", "sales", "Sales Executive", "#e3a008", 3),
    ("Arjun Joshi", "arjun@nivaas.app", "sales", "Sales Executive", "#3b82f6", 3),
    ("Neha Trivedi", "neha@nivaas.app", "sales", "Sales Executive", "#d946ef", 3),
    ("Mitesh Parikh", "accounts@nivaas.app", "accounts", "Accounts Lead", "#22c55e", 0),
]


def build(db: Session) -> dict:
    roles = {r.key: r for r in db.scalars(select(Role))}
    owner = db.scalar(select(User).where(User.email == "owner@nivaas.app")) or db.scalar(
        select(User).join(Role, User.role_id == Role.id).where(Role.key == "owner").order_by(User.id))
    password = hash_password("nivaas123")
    people = {"owner": owner}
    manager = None
    for index, (full, email, role, title, accent, target) in enumerate(MEMBERS):
        existing = db.scalar(select(User).where(User.email == email))
        if existing:  # a half finished earlier run already made this person; reuse them
            if role == "manager":
                manager = existing
            people[email.split("@")[0]] = existing
            continue
        user = User(
            name=full, email=email, title=title, accent=accent, monthly_target=target, password_hash=password,
            role_id=roles[role].id, phone=f"98240000{index + 2:02d}",
            manager_id=manager.id if manager and role == "sales" else None,
        )
        db.add(user)
        db.flush()
        if role == "manager":
            manager = user
        people[email.split("@")[0]] = user
    people["sales"] = [u for k, u in people.items() if k in ("rohan", "kavya", "arjun", "neha")]
    return people
