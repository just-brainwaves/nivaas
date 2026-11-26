import uuid

READ_ENDPOINTS = [
    "/api/auth/me", "/api/users", "/api/roles", "/api/cities", "/api/localities", "/api/categories",
    "/api/properties", "/api/properties/map", "/api/contacts?role=buyer", "/api/contacts?role=seller",
    "/api/contacts?role=partner", "/api/leads", "/api/followups?bucket=overdue", "/api/followups/summary",
    "/api/visits", "/api/deals", "/api/dashboard", "/api/analytics", "/api/analytics?zone=West",
    "/api/finance/summary", "/api/team/performance", "/api/matching/feed", "/api/whatsapp/conversations",
    "/api/whatsapp/templates", "/api/whatsapp/stats", "/api/notifications", "/api/settings/matching",
    "/api/audit", "/api/assistant/history", "/api/activities",
]


def test_every_screen_loads_for_owner(client, owner):
    for path in READ_ENDPOINTS:
        response = client.get(path, headers=owner)
        assert response.status_code == 200, f"{path}: {response.text[:300]}"


def test_demo_business_has_shape(client, owner):
    data = client.get("/api/analytics", headers=owner).json()
    assert data["kpis"]["total_properties"] > 50
    assert data["kpis"]["deals_closed"] > 5
    assert len(data["localities"]) > 20


def test_sales_cannot_see_finance(client, sales):
    assert client.get("/api/finance/summary", headers=sales).status_code == 403
    assert client.get("/api/analytics", headers=sales).status_code == 403


def test_sales_only_sees_own_contacts(client, sales):
    me = client.get("/api/auth/me", headers=sales).json()
    items = client.get("/api/contacts?size=200", headers=sales).json()["items"]
    assert items and all(c["assigned_to"]["id"] == me["id"] for c in items)


def test_floor_price_hidden_from_sales(client, sales, owner):
    assert client.get("/api/properties/1", headers=owner).json()["floor_price"] is not None
    assert client.get("/api/properties/1", headers=sales).json()["floor_price"] is None


def test_duplicate_contact_is_caught(client, owner):
    existing = client.get("/api/contacts?size=1", headers=owner).json()["items"][0]
    payload = {"name": "Someone New", "phone": "+91 " + existing["phone"], "is_buyer": True}
    response = client.post("/api/contacts", json=payload, headers=owner)
    assert response.status_code == 409
    assert response.json()["detail"]["contact"]["id"] == existing["id"]


def test_offline_replay_is_applied_once(client, owner):
    key = str(uuid.uuid4())
    payload = {"name": "Replay Tester", "phone": "9000011122", "is_buyer": True}
    headers = {**owner, "Idempotency-Key": key}
    first = client.post("/api/contacts", json=payload, headers=headers)
    second = client.post("/api/contacts", json=payload, headers=headers)
    assert first.status_code == 201
    assert second.status_code == 201 and second.headers.get("idempotent-replay") == "true"
    assert first.json()["id"] == second.json()["id"]


def test_new_buyer_requirement_finds_matches(client, owner):
    buyer = client.post("/api/contacts", json={"name": "Match Tester", "phone": "9000033344", "is_buyer": True}, headers=owner).json()
    gotri = next(l for l in client.get("/api/localities", headers=owner).json() if l["name"] == "Gotri")
    req = {"transaction": "sale", "locality_ids": [gotri["id"], *gotri["neighbor_ids"]], "budget_max": 30_000_000, "bhk_min": 2, "bhk_max": 3}
    assert client.post(f"/api/contacts/{buyer['id']}/requirements", json=req, headers=owner).status_code == 201
    matches = client.get(f"/api/matching/buyers/{buyer['id']}", headers=owner).json()
    assert matches and matches[0]["score"] >= matches[-1]["score"]


def test_closing_a_deal_marks_property_sold(client, owner):
    prop = client.get("/api/properties?status=available&transaction=sale&size=1", headers=owner).json()["items"][0]
    buyer = client.get("/api/contacts?role=buyer&size=1", headers=owner).json()["items"][0]
    deal = client.post("/api/deals", json={"buyer_id": buyer["id"], "property_id": prop["id"], "brokerage_value": 2}, headers=owner).json()
    closed = client.patch(f"/api/deals/{deal['id']}", json={"stage": "closed", "final_amount": 8_000_000}, headers=owner).json()
    assert closed["money"]["expected"] == 160_000
    assert client.get(f"/api/properties/{prop['id']}", headers=owner).json()["status"] == "sold"


def test_assistant_understands_three_languages(client, owner):
    cases = [
        ("Show all available properties in Gotri", "property_search", "en"),
        ("આ મહિને કેટલી પ્રોપર્ટી વેચાઈ છે?", "deals_summary", "gu"),
        ("કયા વિસ્તારમાં સૌથી વધુ બાયર્સ છે?", "demand_by_area", "gu"),
        ("કયા કર્મચારીઓના ફોલોઅપ બાકી છે?", "pending_followups", "gu"),
        ("₹70 લાખથી ઓછી કિંમતના બધા 2 BHK બતાવો.", "property_search", "gu"),
        ("इस महीने कितने सौदे पूरे हुए हैं?", "deals_summary", "hi"),
        ("किन कर्मचारियों के फॉलो-अप बाकी हैं?", "pending_followups", "hi"),
        ("कल कितनी साइट विजिट हैं?", "visits", "hi"),
        ("Compare this month's sales with last month", "compare_months", "en"),
        ("Show pending brokerage", "pending_brokerage", "en"),
        ("Find buyers for the new property", "match_buyers", "en"),
    ]
    for text, intent, lang in cases:
        data = client.post("/api/assistant/ask", json={"text": text}, headers=owner).json()
        assert data["intent"] == intent, (text, data["intent"])
        assert data["lang"] == lang, (text, data["lang"])
        assert data["reply"]


def test_assistant_actions_wait_for_confirmation(client, owner):
    buyer = client.get("/api/contacts?role=buyer&size=1", headers=owner).json()["items"][0]
    first_name = buyer["name"].split()[0]
    data = client.post("/api/assistant/ask", json={"text": f"Remind me to call {buyer['name']} tomorrow at 5 pm"}, headers=owner).json()
    assert data["intent"] == "create_reminder" and data["action"], data
    before = client.get(f"/api/followups?bucket=upcoming&contact_id={buyer['id']}", headers=owner).json()
    done = client.post(f"/api/assistant/actions/{data['action']['id']}/confirm", json={"lang": "en"}, headers=owner)
    assert done.status_code == 200
    after = client.get(f"/api/followups?bucket=upcoming&contact_id={buyer['id']}", headers=owner).json()
    assert len(after) == len(before) + 1, first_name


def test_assistant_is_owner_only(client, sales):
    assert client.post("/api/assistant/ask", json={"text": "summary"}, headers=sales).status_code == 403


def test_whatsapp_webhook_creates_lead(client, owner):
    payload = {"entry": [{"changes": [{"value": {
        "contacts": [{"wa_id": "919811122233", "profile": {"name": "Webhook Buyer"}}],
        "messages": [{"from": "919811122233", "id": "wamid.test1", "type": "text", "text": {"body": "Need a 2 BHK in Akota"}}],
    }}]}]}
    assert client.post("/api/whatsapp/webhook", json=payload).status_code == 200
    found = client.get("/api/contacts?q=Webhook", headers=owner).json()["items"]
    assert found and found[0]["source"] == "whatsapp"
