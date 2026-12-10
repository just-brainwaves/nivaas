"""Vaastu AI: every tool runs against demo data, and the agent loop streams, saves and replays a conversation.

The OpenAI call is replaced with a scripted model so the tests run offline.
"""

import json

import pytest

from app.core.database import SessionLocal
from app.core.scope import visible_user_ids
from app.models.user import User
from app.services.ai import llm, tools
from app.services.assistant.context import ToolContext

SAMPLES = {
    "search_properties": {"bhk_min": 2, "transaction": "sale", "limit": 5},
    "get_property": {"ref": "PR-0001"},
    "search_people": {"role": "buyer", "priority": "hot"},
    "get_person": {"ref": "a"},
    "match_buyers_for_property": {"property": "PR-0001"},
    "match_properties_for_buyer": {"buyer": "a"},
    "business_overview": {},
    "monthly_trends": {"metrics": ["leads", "deals"]},
    "locality_market": {"metric": "demand"},
    "inventory_mix": {"by": "category"},
    "finance_summary": {},
    "deals_summary": {"period": "this_month"},
    "pending_followups": {},
    "visits_schedule": {"period": "this_week"},
    "pending_brokerage": {},
    "compare_months": {},
    "demand_by_area": {},
    "team_performance": {},
    "show_chart": {"kind": "pie", "title": "Split", "data": [{"label": "A", "value": 2}, {"label": "B", "value": 3}]},
    "show_stats": {"items": [{"label": "Deals", "value": 4}]},
    "show_table": {"columns": ["A", "B"], "rows": [[1, "x"]]},
    "ask_user": {"intro": "A few details", "questions": [{"id": "bhk", "label": "BHK", "kind": "single", "options": ["1", "2", "3"]}]},
    "draft_listing": {"title": "Sunny 3 BHK", "description": "Nice", "category": "flat", "bhk": 3, "asking_price": 7500000},
}


@pytest.fixture()
def ctx(client):
    db = SessionLocal()
    user = db.query(User).filter(User.email == "owner@nivaas.app").one()
    yield ToolContext(db=db, user=user, allowed=visible_user_ids(db, user))
    db.rollback()
    db.close()


@pytest.mark.parametrize("name", list(SAMPLES))
def test_every_tool_runs(ctx, name):
    out = tools.run(ctx, name, json.dumps(SAMPLES[name]))
    assert not (isinstance(out.data, dict) and str(out.data.get("error", "")).startswith("The tool failed")), out.data
    json.dumps(out.data, default=str)
    json.dumps(out.blocks, default=str)


def test_specs_cover_handlers():
    assert {s["function"]["name"] for s in tools.SPECS} == set(tools.HANDLERS)


def test_search_shows_cards(ctx):
    out = tools.run(ctx, "search_properties", "{}")
    assert out.blocks and out.blocks[0]["type"] == "properties"


def test_sales_role_cannot_read_finance(client):
    db = SessionLocal()
    user = db.query(User).filter(User.email == "rohan@nivaas.app").one()
    out = tools.run(ToolContext(db=db, user=user, allowed=visible_user_ids(db, user)), "finance_summary", "{}")
    assert "error" in out.data
    db.close()


def test_agent_streams_saves_and_replays(client, owner, monkeypatch):
    script = iter([
        [{"tool_calls": [{"id": "c1", "name": "business_overview", "arguments": "{}"},
                         {"id": "c2", "name": "monthly_trends", "arguments": "{\"metrics\": [\"deals\"]}"}], "finish": "tool_calls"}],
        [{"text": "Business is **steady**."}, {"tool_calls": [], "finish": "stop"}],
    ])
    monkeypatch.setattr(llm, "is_configured", lambda: True)
    monkeypatch.setattr(llm, "stream_chat", lambda messages, specs=None, model=None: iter(next(script)))

    response = client.post("/api/ai/chat", json={"message": "How is business?"}, headers=owner)
    assert response.status_code == 200
    events = [json.loads(line[5:]) for line in response.text.splitlines() if line.startswith("data:")]
    kinds = [e["type"] for e in events]
    assert kinds[0] == "conversation" and kinds[-1] == "done"
    assert kinds.count("block") >= 2 and "text" in kinds
    convo_id = events[0]["id"]

    listed = client.get("/api/ai/conversations", headers=owner).json()
    assert any(c["id"] == convo_id and c["title"] == "How is business?" for c in listed)

    turns = client.get(f"/api/ai/conversations/{convo_id}", headers=owner).json()["turns"]
    assert turns[0]["role"] == "user"
    parts = turns[1]["parts"]
    assert any(p["kind"] == "block" and p["block"]["type"] == "stats" for p in parts)
    assert any(p["kind"] == "text" and "steady" in p["text"] for p in parts)

    assert client.delete(f"/api/ai/conversations/{convo_id}", headers=owner).status_code == 200


def test_followup_proposal_needs_confirm(client, owner, ctx):
    from app.models.contact import Contact
    person = ctx.db.query(Contact).filter(Contact.is_buyer).first()
    out = tools.run(ctx, "propose_followup", json.dumps({"person": person.code, "due_at": "2099-01-05T11:00", "channel": "whatsapp"}))
    ctx.db.commit()
    action = out.blocks[0]
    assert action["type"] == "action" and action["status"] == "pending"
    done = client.post(f"/api/ai/actions/{action['id']}/confirm", json={}, headers=owner)
    assert done.status_code == 200 and done.json()["status"] == "executed"


def test_buyer_proposal_creates_buyer(client, owner, ctx):
    out = tools.run(ctx, "propose_buyer", json.dumps({"name": "Kavya Desai", "phone": "98250 11223", "budget_max": 8000000, "localities": ["Alkapuri"]}))
    ctx.db.commit()
    action = out.blocks[0]
    done = client.post(f"/api/ai/actions/{action['id']}/confirm", json={}, headers=owner)
    assert done.status_code == 200, done.text
    assert done.json()["result"]["contact_id"]


def test_helpers_need_key(client, owner, monkeypatch):
    monkeypatch.setattr(llm, "is_configured", lambda: False)
    assert client.post("/api/ai/listing/parse", json={"text": "3 bhk in alkapuri 80 lakh"}, headers=owner).status_code == 400


def test_agent_stops_after_questions(client, owner, monkeypatch):
    calls = {"n": 0}

    def fake(messages, specs=None, model=None):
        calls["n"] += 1
        return iter([{"tool_calls": [{"id": "q1", "name": "ask_user", "arguments": json.dumps(
            {"intro": "A few details", "questions": [{"id": "bhk", "label": "BHK", "kind": "single", "options": ["2", "3"]}]})}], "finish": "tool_calls"}])

    monkeypatch.setattr(llm, "is_configured", lambda: True)
    monkeypatch.setattr(llm, "stream_chat", fake)
    text = client.post("/api/ai/chat", json={"message": "List my flat in Gotri"}, headers=owner).text
    blocks = [json.loads(l[5:])["block"] for l in text.splitlines() if l.startswith("data:") and '"block"' in l]
    assert blocks[0]["type"] == "questions" and calls["n"] == 1
