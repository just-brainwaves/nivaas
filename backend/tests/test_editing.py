"""Anything a person can create, they can also correct."""

from app.core.clock import now


def _buyer(client, headers, phone, **extra):
    response = client.post("/api/contacts", json={"name": "Edit Tester", "phone": phone, "is_buyer": True, **extra}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def _property(client, headers):
    return client.get("/api/properties?status=available&transaction=sale&size=5", headers=headers).json()["items"]


def test_new_employee_can_edit_what_they_create(client, owner):
    body = {"name": "Fresh Joiner", "email": "fresh@nivaas.app", "password": "secret1", "role_key": "sales"}
    assert client.post("/api/users", json=body, headers=owner).status_code == 201
    token = client.post("/api/auth/login", json={"email": body["email"], "password": body["password"]}).json()["token"]
    me = {"Authorization": f"Bearer {token}"}

    buyer = _buyer(client, me, "9100000001")
    edited = client.patch(f"/api/contacts/{buyer['id']}", json={"name": "Renamed Buyer", "is_seller": True, "priority": "hot"}, headers=me)
    assert edited.status_code == 200, edited.text
    assert (edited.json()["name"], edited.json()["is_seller"]) == ("Renamed Buyer", True)

    lead = client.get(f"/api/leads?contact_id={buyer['id']}", headers=me).json()[0]
    assert lead["priority"] == "hot"
    lead = client.patch(f"/api/leads/{lead['id']}", json={"source": "referral", "stage": "contacted"}, headers=me).json()
    assert (lead["source"], lead["stage"]) == ("referral", "contacted")

    props = _property(client, me)
    when = now().replace(microsecond=0).isoformat()
    follow = client.post("/api/followups", json={"contact_id": buyer["id"], "due_at": when}, headers=me).json()
    follow = client.patch(f"/api/followups/{follow['id']}", json={"channel": "meeting", "note": "Bring brochure"}, headers=me).json()
    assert (follow["channel"], follow["note"]) == ("meeting", "Bring brochure")

    visit = client.post("/api/visits", json={"contact_id": buyer["id"], "property_id": props[0]["id"], "scheduled_at": when}, headers=me).json()
    visit = client.patch(f"/api/visits/{visit['id']}", json={"property_id": props[1]["id"], "meeting_point": "Gate 2"}, headers=me).json()
    assert (visit["property"]["id"], visit["meeting_point"]) == (props[1]["id"], "Gate 2")

    note = client.post("/api/activities", json={"contact_id": buyer["id"], "kind": "note", "summary": "Typo"}, headers=me).json()
    assert client.patch(f"/api/activities/{note['id']}", json={"summary": "Fixed"}, headers=me).json()["summary"] == "Fixed"

    deal = client.post("/api/deals", json={"buyer_id": buyer["id"], "property_id": props[0]["id"]}, headers=me).json()
    deal = client.patch(f"/api/deals/{deal['id']}", json={"property_id": props[1]["id"], "brokerage_value": 2, "notes": "Agreed"}, headers=me).json()
    assert (deal["property"]["id"], deal["brokerage_value"]) == (props[1]["id"], 2)
    offer = client.post(f"/api/deals/{deal['id']}/offers", json={"party": "buyer", "amount": 100}, headers=me).json()
    assert client.patch(f"/api/deals/{deal['id']}/offers/{offer['id']}", json={"amount": 200}, headers=me).json()["amount"] == 200
    # negotiation has begun, so the parties are fixed
    assert client.patch(f"/api/deals/{deal['id']}", json={"property_id": props[0]["id"]}, headers=me).status_code == 400

    payment = client.post(f"/api/deals/{deal['id']}/payments", json={"amount": 10, "received_on": "2026-01-01"}, headers=owner).json()
    path = f"/api/deals/{deal['id']}/payments/{payment['id']}"
    assert client.patch(path, json={"amount": 20}, headers=owner).json()["amount"] == 20
    assert client.patch(path, json={"amount": 30}, headers=me).status_code == 403

    # work cannot be handed to a colleague without the assign permission
    assert client.patch(f"/api/visits/{visit['id']}", json={"user_id": 1}, headers=me).status_code == 403


def test_contact_edit_is_validated(client, owner):
    first, second = _buyer(client, owner, "9100000002"), _buyer(client, owner, "9100000003")
    path = f"/api/contacts/{first['id']}"
    assert client.patch(path, json={"phone": second["phone"]}, headers=owner).status_code == 409
    assert client.patch(path, json={"name": ""}, headers=owner).status_code == 422
    assert client.patch(path, json={"priority": "boiling"}, headers=owner).status_code == 422
    assert client.patch(path, json={"is_buyer": False}, headers=owner).status_code == 400
    assert client.get(path, headers=owner).json()["is_buyer"] is True


def test_sales_cannot_edit_other_peoples_records(client, owner, sales):
    other = _buyer(client, owner, "9100000004")
    assert client.patch(f"/api/contacts/{other['id']}", json={"name": "Nope"}, headers=sales).status_code == 403


def test_seller_who_becomes_buyer_enters_pipeline(client, owner):
    seller = client.post("/api/contacts", json={"name": "Only Seller", "phone": "9100000005", "is_seller": True}, headers=owner).json()
    assert client.get(f"/api/leads?contact_id={seller['id']}", headers=owner).json() == []
    client.patch(f"/api/contacts/{seller['id']}", json={"is_buyer": True}, headers=owner)
    assert len(client.get(f"/api/leads?contact_id={seller['id']}", headers=owner).json()) == 1


def test_own_profile(client, accounts):
    assert client.patch("/api/auth/me", json={"phone": "9876500000"}, headers=accounts).json()["phone"] == "9876500000"
    assert client.patch("/api/auth/me", json={"new_password": "changed1", "current_password": "wrong"}, headers=accounts).status_code == 400
    role = client.get("/api/auth/me", headers=accounts).json()["role"]["key"]
    assert client.patch("/api/auth/me", json={"role_key": "owner"}, headers=accounts).json()["role"]["key"] == role


def test_saving_a_finished_followup_again_does_not_duplicate(client, owner):
    buyer = _buyer(client, owner, "9100000006")
    item = client.post("/api/followups", json={"contact_id": buyer["id"], "due_at": now().isoformat()}, headers=owner).json()
    path = f"/api/followups/{item['id']}"
    client.patch(path, json={"status": "done", "outcome": "Spoke"}, headers=owner)
    before = len(client.get(f"/api/contacts/{buyer['id']}/timeline", headers=owner).json())
    client.patch(path, json={"status": "done", "outcome": "Spoke twice"}, headers=owner)
    assert len(client.get(f"/api/contacts/{buyer['id']}/timeline", headers=owner).json()) == before
    assert client.patch(path, json={"status": "pending"}, headers=owner).json()["completed_at"] is None
