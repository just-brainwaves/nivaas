import os
import tempfile

import pytest

_db = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_db}"
os.environ["SEED_DEMO_DATA"] = "true"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


def _login(client, email: str) -> dict:
    response = client.post("/api/auth/login", json={"email": email, "password": "nivaas123"})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


@pytest.fixture(scope="session")
def owner(client):
    return _login(client, "owner@nivaas.app")


@pytest.fixture(scope="session")
def sales(client):
    return _login(client, "rohan@nivaas.app")


@pytest.fixture(scope="session")
def accounts(client):
    return _login(client, "accounts@nivaas.app")
