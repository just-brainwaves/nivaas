from types import SimpleNamespace

from app.services import finance
from app.services.matching.config import MatchConfig
from app.services.matching.scoring import score_pair
from app.services.settings_store import DEFAULTS

CFG = MatchConfig.from_settings(DEFAULTS["matching"])


def _req(**over):
    base = dict(locality_ids=[1], budget_min=5_000_000, budget_max=7_000_000, bhk_min=2, bhk_max=2, area_min=None,
                area_max=None, parking_required=True, furnishing="any", amenities=[], floor_pref="any",
                category_id=None, transaction="sale", must_have=["transaction", "budget"])
    return SimpleNamespace(**{**base, **over})


def _prop(**over):
    base = dict(locality_id=1, locality=SimpleNamespace(name="Gotri"), category_id=1, category=SimpleNamespace(name="Apartment"),
                transaction="sale", status="available", bhk=2, parking=1, furnishing="semi_furnished", amenities=[], floor=3,
                asking_price=6_500_000, rent=None, carpet_area=1000, builtup_area=None, super_area=None, plot_area=None)
    prop = SimpleNamespace(**{**base, **over})
    prop.effective_price = prop.asking_price if prop.transaction == "sale" else prop.rent
    prop.area = prop.carpet_area
    return prop


def test_perfect_match_is_excellent():
    result = score_pair(_req(), _prop(), set(), CFG)
    assert result.score == 100 and result.tier == "excellent"


def test_nearby_locality_gets_partial_credit():
    result = score_pair(_req(), _prop(locality_id=2, locality=SimpleNamespace(name="Sevasi")), {2}, CFG)
    assert 80 <= result.score < 100


def test_budget_must_have_blocks_even_when_rest_is_perfect():
    result = score_pair(_req(), _prop(asking_price=9_000_000), set(), CFG)
    assert result.blocked and not result.is_match


def test_sold_property_never_matches():
    assert not score_pair(_req(), _prop(status="sold"), set(), CFG).is_match


def test_transaction_mismatch_blocks():
    assert score_pair(_req(transaction="rent"), _prop(), set(), CFG).blocked


def test_brokerage_example_from_scope():
    deal = SimpleNamespace(final_amount=8_000_000, asking_price=8_000_000, brokerage_mode="percent", brokerage_value=2,
                           partner_share_pct=0, incentive_pct=10, payments=[SimpleNamespace(kind="brokerage", amount=60_000)], stage="closed")
    money = finance.money(deal)
    assert money["expected"] == 160_000
    assert money["pending"] == 100_000
    assert money["incentive_due"] == 16_000
