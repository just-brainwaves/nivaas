"""Locality and zone intelligence: where stock sits and where buyers want to be."""

from collections import defaultdict
from statistics import median

from app.services.analytics.dataset import Dataset

LIVE = {"available", "on_hold", "negotiation"}


def localities(ds: Dataset) -> list[dict]:
    rows: dict[int, dict] = {}

    def row(locality_id: int) -> dict:
        if locality_id not in rows:
            loc = ds.localities[locality_id]
            rows[locality_id] = {
                "id": loc.id, "name": loc.name, "zone": loc.zone, "lat": loc.lat, "lng": loc.lng,
                "supply": 0, "demand": 0, "deals": 0, "visits": 0, "_prices": [], "_psf": [],
            }
        return rows[locality_id]

    for prop in ds.properties:
        target = row(prop.locality_id)
        if prop.status in LIVE:
            target["supply"] += 1
            if prop.transaction == "sale" and prop.asking_price:
                target["_prices"].append(prop.asking_price)
                if prop.carpet_area:
                    target["_psf"].append(prop.asking_price / prop.carpet_area)
    for req in ds.requirements:
        for locality_id in req.locality_ids or []:
            if locality_id in ds.localities:
                row(locality_id)["demand"] += 1
    by_property = {p.id: p.locality_id for p in ds.properties}
    for deal in ds.deals:
        if deal.stage == "closed" and ds.in_range(deal.closed_at):
            row(by_property[deal.property_id])["deals"] += 1
    for visit in ds.visits:
        if ds.in_range(visit.scheduled_at):
            row(by_property[visit.property_id])["visits"] += 1

    output = []
    for item in rows.values():
        prices, psf = item.pop("_prices"), item.pop("_psf")
        item["median_price"] = round(median(prices)) if prices else None
        item["price_per_sqft"] = round(median(psf)) if psf else None
        item["gap"] = item["demand"] - item["supply"]
        item["heat"] = round(item["demand"] / (item["supply"] + 1), 2)
        output.append(item)
    return sorted(output, key=lambda r: (r["demand"] + r["supply"]), reverse=True)


def zones(rows: list[dict]) -> list[dict]:
    totals: dict[str, dict] = defaultdict(lambda: {"supply": 0, "demand": 0, "deals": 0, "visits": 0, "localities": 0})
    for item in rows:
        bucket = totals[item["zone"]]
        bucket["localities"] += 1
        for key in ("supply", "demand", "deals", "visits"):
            bucket[key] += item[key]
    return [{"zone": zone, **values} for zone, values in sorted(totals.items(), key=lambda kv: -kv[1]["demand"])]
