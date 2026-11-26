"""Sellers, channel partners and the property stock."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.contact import Contact
from app.models.location import Locality
from app.models.property import Property, PropertyCategory, PropertyHistory
from app.seed.demo.common import AMENITIES, SOCIETIES, name, past, phone, rng, round_to
from app.seed.vadodara import LOCALITIES

TIER_PSF = {1: (6800, 9200), 2: (4300, 6200), 3: (2900, 4300)}
CARPET = {1: (480, 650), 2: (820, 1150), 3: (1250, 1750), 4: (1950, 2700), 5: (2900, 3800)}
CATEGORY_MIX = [
    ("Residential Apartment", 54), ("Villa / Bungalow", 9), ("Independent House", 7), ("Builder Floor", 4),
    ("Residential Plot", 6), ("Commercial Shop", 8), ("Office Space", 7), ("Showroom", 3), ("Industrial Property", 2),
]
STATUS_MIX = [("available", 58), ("on_hold", 5), ("negotiation", 7), ("sold", 21), ("rented", 6), ("inactive", 3)]


def _pick(pairs):
    labels, weights = zip(*pairs)
    return rng.choices(labels, weights=weights)[0]


def _contacts(db: Session, count: int, sales: list, code_start: int, **flags) -> list[Contact]:
    made = []
    for index in range(count):
        person = Contact(
            code=f"CT-{code_start + index:04d}", name=name(), phone=phone(), source=rng.choice(["walk_in", "referral", "property_portal"]),
            assigned_to_id=rng.choice(sales).id, status="active", priority=rng.choice(["warm", "warm", "cold", "hot"]),
            created_at=past(380, 20), whatsapp_opt_in=rng.random() < 0.7, **flags,
        )
        if flags.get("is_partner"):
            person.company = f"{person.name.split()[1]} Realty"
            person.partner_share_pct = rng.choice([20, 25, 30, 40, 50])
        db.add(person)
        made.append(person)
    db.flush()
    return made


def _property(index: int, cat: PropertyCategory, loc: Locality, tier: int, owner: Contact, partner: Contact | None, added_by) -> Property:
    created = past(370, 0)
    transaction = "rent" if cat.group in ("residential", "commercial") and rng.random() < 0.18 else "sale"
    bhk = _pick([(1, 10), (2, 38), (3, 36), (4, 12), (5, 4)]) if cat.has_bhk else None
    if cat.name == "Villa / Bungalow":
        bhk = rng.choice([3, 4, 4, 5])
    low, high = CARPET[bhk] if bhk else (300, 2400)
    carpet = round_to(rng.uniform(low, high), 5)
    psf = rng.uniform(*TIER_PSF[tier]) * (1.25 if cat.group == "commercial" else 1) * (1.1 if cat.name == "Villa / Bungalow" else 1)
    plot = round_to(carpet * rng.uniform(1.4, 2.2), 10) if cat.name in ("Villa / Bungalow", "Independent House", "Residential Plot") else None
    price = round_to((plot or carpet) * psf * (0.55 if cat.name == "Residential Plot" else 1), 50_000)
    society = rng.choice(SOCIETIES)
    label = f"{bhk} BHK {cat.name.split(' /')[0]}" if bhk else cat.name
    floor = rng.randint(0, 12) if cat.name in ("Residential Apartment", "Office Space") else rng.choice([0, 1])
    return Property(
        code=f"PR-{index:04d}", title=f"{label} at {society}", category_id=cat.id, transaction=transaction,
        source="owner" if not partner else "broker", owner_id=owner.id, partner_id=partner.id if partner else None,
        description=f"Well kept {label.lower()} in {loc.name}, close to daily needs and good schools.",
        bhk=bhk, bathrooms=(bhk or 1) if bhk else None, balconies=rng.randint(0, 2) if bhk else None,
        carpet_area=carpet, builtup_area=round_to(carpet * 1.18, 5), super_area=round_to(carpet * 1.42, 5), plot_area=plot,
        floor=floor, total_floors=max(floor + rng.randint(0, 6), 1), furnishing=rng.choice(["unfurnished", "semi_furnished", "furnished"]),
        parking=rng.choice([0, 1, 1, 1, 2]), lift=floor > 2, amenities=rng.sample(AMENITIES, rng.randint(2, 6)),
        age_years=rng.choice([0, 1, 2, 3, 5, 8, 12]), construction=rng.choice(["ready", "ready", "ready", "under_construction"]),
        facing=rng.choice(["East", "North", "West", "South", "North East"]), road_width_ft=rng.choice([30, 40, 60, 80]),
        asking_price=price, expected_price=round_to(price * 0.96, 50_000), floor_price=round_to(price * 0.9, 50_000),
        rent=round_to(price * rng.uniform(0.0024, 0.0032), 500) if transaction == "rent" else None,
        deposit=round_to(price * 0.009, 5000) if transaction == "rent" else None,
        maintenance=rng.choice([1500, 2000, 2500, 3500]), brokerage_terms="1% from each side" if transaction == "sale" else "One month rent",
        city_id=loc.city_id, locality_id=loc.id, society=society, address=f"{rng.randint(1, 240)}, {society}, {loc.name}",
        pincode=loc.pincode, lat=loc.lat + rng.uniform(-0.006, 0.006), lng=loc.lng + rng.uniform(-0.006, 0.006),
        landmarks=f"Near {rng.choice(['main road', 'school', 'hospital', 'mall', 'garden', 'temple'])}",
        status=_pick(STATUS_MIX), added_by_id=added_by.id, created_at=created, updated_at=created,
    )


def build(db: Session, team: dict, count: int = 128) -> dict:
    sales = team["sales"]
    sellers = _contacts(db, 52, sales, 1, is_seller=True)
    partners = _contacts(db, 12, sales, 53, is_partner=True)
    categories = {c.name: c for c in db.scalars(select(PropertyCategory))}
    places = {l.name: l for l in db.scalars(select(Locality)).unique()}
    tiers = {row[0]: row[6] for row in LOCALITIES}
    weights = [6 if tiers[n] == 2 else 4 if tiers[n] == 1 else 3 for n in places]

    props = []
    for index in range(1, count + 1):
        loc = rng.choices(list(places.values()), weights=weights)[0]
        cat = categories[_pick(CATEGORY_MIX)]
        partner = rng.choice(partners) if rng.random() < 0.3 else None
        added_by = rng.choice(sales + [team["priya"]])
        prop = _property(index, cat, loc, tiers[loc.name], rng.choice(sellers), partner, added_by)
        db.add(prop)
        props.append(prop)
    db.flush()

    for prop in rng.sample(props, 22):
        cut = round_to(prop.asking_price * rng.uniform(0.03, 0.08), 50_000)
        db.add(PropertyHistory(property_id=prop.id, field="asking_price", old_value=str(prop.asking_price + cut),
                               new_value=str(prop.asking_price), user_id=prop.added_by_id, at=past(60)))
    return {"sellers": sellers, "partners": partners, "properties": props}
