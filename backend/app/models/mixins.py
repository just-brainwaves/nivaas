from datetime import datetime

from sqlalchemy.orm import Mapped, mapped_column

from app.core.clock import now


class Timestamped:
    created_at: Mapped[datetime] = mapped_column(default=now, index=True)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
