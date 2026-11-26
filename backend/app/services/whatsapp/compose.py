"""Message builders for property shares and templates."""

import re

from app.models.property import Property


def rupees(value: float | None) -> str:
    if not value:
        return "Price on request"
    if value >= 1e7:
        return f"₹{value / 1e7:.2f} Cr"
    if value >= 1e5:
        return f"₹{value / 1e5:.1f} Lakh"
    return f"₹{value:,.0f}"


def property_message(prop: Property, company: str) -> str:
    facts = [prop.category.name]
    if prop.bhk:
        facts.insert(0, f"{prop.bhk} BHK")
    if prop.carpet_area:
        facts.append(f"{prop.carpet_area:.0f} sq ft carpet")
    if prop.furnishing:
        facts.append(prop.furnishing.replace("_", " "))
    price = rupees(prop.asking_price) if prop.transaction == "sale" else f"{rupees(prop.rent)} per month"
    lines = [
        f"*{prop.title}*",
        f"{prop.society + ', ' if prop.society else ''}{prop.locality.name}, Vadodara",
        " · ".join(facts),
        f"*{price}*",
    ]
    if prop.amenities:
        lines.append("Amenities: " + ", ".join(prop.amenities[:5]))
    if prop.lat and prop.lng:
        lines.append(f"Location: https://maps.google.com/?q={prop.lat},{prop.lng}")
    lines.append(f"Ref {prop.code} · {company}")
    return "\n".join(lines)


def render(body: str, values: dict[str, str]) -> str:
    return re.sub(r"\{\{(\w+)\}\}", lambda m: values.get(m.group(1), m.group(0)), body)
