from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import now
from app.core.database import get_db
from app.core.deps import current_user
from app.core.security import create_token, verify_password
from app.models.user import User
from app.schemas.users import LoginIn, MeOut, TokenOut
from app.services import audit

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(func.lower(User.email) == body.email.strip().lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password is incorrect")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account has been deactivated")
    user.last_login_at = now()
    audit.record(db, user, "login", "user", user.id)
    db.commit()
    return TokenOut(token=create_token(user.id), user=MeOut.model_validate(user))


@router.get("/me", response_model=MeOut)
def me(user: User = Depends(current_user)):
    return user
