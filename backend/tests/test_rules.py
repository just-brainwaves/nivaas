"""Production input rules and seller privacy."""

from datetime import timedelta

from app.core.clock import now


def test_phone_must_be_indian_mobile(client, owner):
    for bad in ("12345", "98765432101", "5123456789", "00000000000"):
        r = client.post("/api/contacts", json={"name": "Bad Phone", "phone": bad, "is_buyer": True}, headers=owner)
        assert r.status_code == 422, bad
    r = client.post("/api/contacts", json={"name": "Good Phone", "phone": "+91 70000 11122", "is_buyer": True}, headers=owner)
    assert r.status_code == 201 and r.json()["phone"] == "7000011122"
    assert client.patch(f"/api/contacts/{r.json()['id']}", json={"alt_phone": "123"}, headers=owner).status_code == 422


def test_contact_needs_a_role_and_valid_email(client, owner):
    assert client.post("/api/contacts", json={"name": "No Role", "phone": "7000011199"}, headers=owner).status_code == 422
    body = {"name": "Mail", "phone": "7000011198", "is_buyer": True, "email": "nope"}
    assert client.post("/api/contacts", json=body, headers=owner).status_code == 422


def test_requirement_ranges(client, owner):
    c = client.post("/api/contacts", json={"name": "Range", "phone": "7000011197", "is_buyer": True}, headers=owner).json()
    bad = client.post(f"/api/contacts/{c['id']}/requirements", json={"budget_min": 9e6, "budget_max": 1e6}, headers=owner)
    assert bad.status_code == 422
    bad = client.post(f"/api/contacts/{c['id']}/requirements", json={"budget_max": -5}, headers=owner)
    assert bad.status_code == 422


def test_no_scheduling_in_the_past(client, owner):
    c = client.post("/api/contacts", json={"name": "Past", "phone": "7000011196", "is_buyer": True}, headers=owner).json()
    past = (now() - timedelta(days=1)).isoformat()
    assert client.post("/api/followups", json={"contact_id": c["id"], "due_at": past}, headers=owner).status_code == 422


def test_property_consistency(client, owner):
    p = client.get("/api/properties?transaction=sale&size=1", headers=owner).json()["items"][0]
    assert client.patch(f"/api/properties/{p['id']}", json={"floor": 50, "total_floors": 4}, headers=owner).status_code == 400
    assert client.patch(f"/api/properties/{p['id']}", json={"asking_price": -1}, headers=owner).status_code == 422
    assert client.patch(f"/api/properties/{p['id']}", json={"pincode": "12"}, headers=owner).status_code == 422


def test_seller_details_hidden_from_other_agents(client, owner, sales):
    me = client.get("/api/auth/me", headers=sales).json()
    items = client.get("/api/properties?size=200&status=", headers=sales).json()["items"]
    hidden = [p for p in items if p["seller_hidden"]]
    assert hidden, "sales should not handle every seller"
    for p in hidden:
        assert p["address"] == "" and (p["owner"] is None or p["owner"]["phone"] == "")
    shown = [p for p in items if p["added_by"]["id"] == me["id"]]
    assert all(not p["seller_hidden"] for p in shown)
    full = client.get(f"/api/properties/{hidden[0]['id']}", headers=owner).json()
    assert not full["seller_hidden"]


def test_whatsapp_share_has_no_exact_location(client, owner):
    from app.core.database import SessionLocal
    from app.models.property import Property
    from app.services.whatsapp.compose import property_message

    with SessionLocal() as db:
        prop = db.query(Property).filter(Property.society != "").first()
        text = property_message(prop, "Nivaas")
        assert "maps.google" not in text and prop.society not in text


def test_hidden_fields_survive_an_edit_by_another_agent(client, owner, sales):
    items = client.get("/api/properties?size=200&status=", headers=sales).json()["items"]
    target = next(p for p in items if p["seller_hidden"] and p["owner_id"] is None)
    before = client.get(f"/api/properties/{target['id']}", headers=owner).json()
    r = client.patch(f"/api/properties/{target['id']}", json={"address": "", "owner_id": None, "description": "Edited"}, headers=sales)
    if r.status_code == 403:
        return  # sales cannot edit listings at all
    after = client.get(f"/api/properties/{target['id']}", headers=owner).json()
    assert after["address"] == before["address"] and after["owner_id"] == before["owner_id"]


def test_land_never_keeps_bedrooms(client, owner):
    cats = client.get("/api/categories", headers=owner).json()
    agri = next(c for c in cats if "Agri" in c["name"])
    loc = client.get("/api/localities", headers=owner).json()[0]
    body = {"title": "Farm land near Padra", "category_id": agri["id"], "locality_id": loc["id"], "asking_price": 5e6,
            "bhk": 3, "floor": 2, "plot_area": 87120}
    r = client.post("/api/properties?force=true", json=body, headers=owner)
    assert r.status_code == 201, r.text
    assert (r.json()["bhk"], r.json()["floor"], r.json()["plot_area"]) == (None, None, 87120)


def test_voice_status_open_to_everyone(client, sales):
    assert client.get("/api/voice/status", headers=sales).status_code == 200


def test_upload_photo_and_reject_other_files(client, owner, tmp_path, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "media_dir", str(tmp_path))
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    r = client.post("/api/media", files={"file": ("x.png", png, "image/png")}, headers=owner)
    assert r.status_code == 201 and r.json()["kind"] == "image"
    assert client.get(r.json()["url"]).content == png
    bad = client.post("/api/media", files={"file": ("evil.png", b"<script>", "image/png")}, headers=owner)
    assert bad.status_code == 400
    assert client.get("/api/media/..%2Fnivaas.db").status_code == 404


def test_buyer_and_requirement_in_one_step(client, owner):
    body = {"name": "One Step Buyer", "phone": "7000011155", "is_buyer": True,
            "requirement": {"transaction": "sale", "budget_max": 8e6, "bhk_min": 2, "bhk_max": 3}}
    c = client.post("/api/contacts", json=body, headers=owner)
    assert c.status_code == 201, c.text
    reqs = client.get(f"/api/contacts/{c.json()['id']}/requirements", headers=owner).json()
    assert len(reqs) == 1 and reqs[0]["budget_max"] == 8e6
    lead = client.get(f"/api/leads?contact_id={c.json()['id']}", headers=owner).json()[0]
    assert lead["requirement_id"] == reqs[0]["id"]
    bad = {**body, "phone": "7000011156", "requirement": {"budget_min": 9e6, "budget_max": 1e6}}
    assert client.post("/api/contacts", json=bad, headers=owner).status_code == 422
