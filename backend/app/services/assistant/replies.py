"""Turns tool facts into a natural sentence in the speaker's language."""

from app.services.assistant.phrases import P, PERIODS, UNITS


def say(key: str, lang: str, **values) -> str:
    template = P[key].get(lang) or P[key]["en"]
    return template.format(**values)


def money(value: float | None, lang: str) -> str:
    value = value or 0
    if value >= 1e7:
        return f"₹{value / 1e7:.2f} {UNITS['crore'][lang]}"
    if value >= 1e5:
        return f"₹{value / 1e5:.1f} {UNITS['lakh'][lang]}"
    return f"₹{value:,.0f}"


def period(key: str, lang: str) -> str:
    return PERIODS.get(key, PERIODS["this_month"])[lang]


def _joined(pairs: list[tuple[str, int]]) -> str:
    return ", ".join(f"{name} ({count})" for name, count in pairs) or "none"


def compose(intent: str, lang: str, f: dict) -> str:
    if intent == "property_search":
        area = say("area.in", lang, name=f["area"]) if f["area"] else ""
        if not f["count"]:
            inline = f" {area.strip()}" if area else ""
            return say("property.none", lang, area=inline)
        return say("property.found_one" if f["count"] == 1 else "property.found", lang, count=f["count"], area=area, cheapest=money(f["cheapest"], lang))
    if intent == "demand_by_area":
        if not f["top"]:
            return say("demand.none", lang)
        return say("demand.top", lang, top=f["top"], count=f["count"], others=_joined(f["ranking"][1:4]))
    if intent == "deals_summary":
        label = period(f["period"], lang)
        if not f["count"]:
            return say("deals.none", lang, period=label)
        return say("deals.some", lang, period=label, period_cap=label.capitalize(), count=f["count"],
                   value=money(f["value"], lang), brokerage=money(f["brokerage"], lang))
    if intent == "pending_followups":
        if not f["count"]:
            return say("followups.none", lang)
        top, n = f["ranking"][0]
        return say("followups.some", lang, count=f["count"], people=f["people"], top=top, n=n)
    if intent == "visits":
        key = "visits.some" if f["count"] else "visits.none"
        return say(key, lang, count=f["count"], period=period(f["period"], lang))
    if intent == "pending_brokerage":
        return say("brokerage", lang, total=money(f["total"], lang), count=f["count"], received=money(f["received"], lang))
    if intent == "compare_months":
        cur, prev = f["current"], f["previous"]
        if prev["deals"] and cur["deals"] != prev["deals"]:
            pct = round(abs(cur["deals"] - prev["deals"]) / prev["deals"] * 100)
            trend = say("trend.up" if cur["deals"] > prev["deals"] else "trend.down", lang, pct=pct)
        else:
            trend = say("trend.flat", lang) if cur["deals"] == prev["deals"] else ""
        return say("compare", lang, d1=cur["deals"], v1=money(cur["value"], lang), b1=cur["buyers"],
                   d0=prev["deals"], v0=money(prev["value"], lang), b0=prev["buyers"], trend=trend).strip()
    if intent == "match_buyers":
        key = "match.some" if f["count"] else "match.none"
        return say(key, lang, count=f["count"], property=f["property"], code=f["code"], best=f["best"])
    if intent == "business_summary":
        return say("summary", lang, available=f["available_properties"], active=f["active_leads"], hot=f["hot_leads"],
                   visits=f["upcoming_visits"], deals=f["this_month"]["deals_closed"], pending=money(f["pending_commission"], lang))
    if intent == "team_performance":
        return say("team", lang, top=f["top"], deals=f["deals"]) if f["top"] else say("team.none", lang)
    return say("help", lang)
