"""Loads sample data in the background. On a remote database (Neon) it takes minutes, longer than any web request may wait."""

import logging
import threading

from app.core.database import SessionLocal

log = logging.getLogger("nivaas.seed")
_lock = threading.Lock()
state = {"status": "idle", "message": ""}


def start() -> bool:
    with _lock:
        if state["status"] == "running":
            return False
        state.update(status="running", message="")
    threading.Thread(target=_run, name="demo-seed", daemon=True).start()
    return True


def _run() -> None:
    from app.seed.bootstrap import load_demo
    try:
        with SessionLocal() as db:
            created = load_demo(db)
        state.update(status="done", message="" if created else "The business already has listings")
    except Exception as error:  # report it to the Settings screen instead of dying silently
        log.exception("Sample data failed")
        state.update(status="error", message=str(error)[:300])
