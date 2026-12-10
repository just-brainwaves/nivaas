"""A clean install has types and localities ready, and the owner can load sample data into it."""

import os
import subprocess
import sys
import tempfile

SCRIPT = r"""
from fastapi.testclient import TestClient
from app.main import app
with TestClient(app) as c:
    h = {"Authorization": "Bearer " + c.post("/api/auth/login", json={"email": "boss@example.com", "password": "Secret123!"}).json()["token"]}
    assert len(c.get("/api/categories", headers=h).json()) >= 5, "no property types"
    assert c.get("/api/properties", headers=h).json()["total"] == 0
    r = c.post("/api/demo-data", headers=h)
    assert r.status_code == 200, r.text
    import time
    for _ in range(120):
        st = c.get("/api/demo-data", headers=h).json()
        if st["status"] != "running":
            break
        time.sleep(0.5)
    assert st["status"] == "done", st
    assert c.get("/api/properties", headers=h).json()["total"] > 10
    assert c.post("/api/demo-data", headers=h).status_code == 400
print("ok")
"""


def test_clean_start_then_demo():
    db = os.path.join(tempfile.mkdtemp(), "clean.db")
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{db}", "SEED_DEMO_DATA": "false",
           "OWNER_EMAIL": "boss@example.com", "OWNER_PASSWORD": "Secret123!"}
    out = subprocess.run([sys.executable, "-c", SCRIPT], env=env, capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(__file__)))
    assert "ok" in out.stdout, out.stderr[-1500:]
