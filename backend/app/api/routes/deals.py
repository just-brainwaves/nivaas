from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, object_session

from app.core.clock import now
from app.core.database import get_db
from app.core.deps import current_user, require
from app.core.errors import bad_request, conflict, forbidden, not_found
from app.core.lookup import get_or_404, reject_nulls
from app.core.scope import apply_scope, can_touch, check_assignee
from app.models.deal import DEAL_STAGES, Deal, Negotiation, Payment
from app.models.contact import Contact
from app.models.property import Property
from app.models.user import User
from app.schemas.operations import DealIn, DealOut, DealPatch, OfferIn, OfferOut, OfferPatch, PaymentIn, PaymentOut, PaymentPatch
from app.services import audit, codes, finance, notify, timeline
from app.services import properties as property_svc
from app.api.routes.contacts import visible

router = APIRouter(prefix="/deals", tags=["deals"])
EARLY_STAGES = ("interested", "shared", "visited")
STAGE_TO_PROPERTY = {"negotiation": "negotiation", "token": "on_hold", "booked": "on_hold"}


def present(deal: Deal, user: User) -> DealOut:
    out = DealOut.model_validate(deal)
    db = object_session(deal)
    if out.seller and deal.seller and db and not can_touch(db, user, deal.seller.assigned_to_id):
        out = out.model_copy(update={"seller": out.seller.model_copy(update={"phone": ""})})
    return out.model_copy(update={"money": finance.money(deal) if user.can("finance.view") or deal.user_id == user.id else {}})


def _deal(db: Session, user: User, deal_id: int) -> Deal:
    deal = get_or_404(db, Deal, deal_id, "Deal")
    if not (user.can("finance.view") or can_touch(db, user, deal.user_id)):
        raise forbidden()
    return deal


def _patch_child(db: Session, user: User, model, label: str, deal_id: int, child_id: int, body):
    row = get_or_404(db, model, child_id, label.title())
    if row.deal_id != deal_id:
        raise not_found(label.title())
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(model, changes)
    for key, value in changes.items():
        setattr(row, key, value)
    audit.record(db, user, f"update_{label}", "deal", deal_id, row=child_id, **changes)
    db.commit()
    db.refresh(row)
    return row


def _scoped(db: Session, user: User):
    query = select(Deal)
    return query if user.can("finance.view") else apply_scope(query, Deal.user_id, db, user)


@router.get("", response_model=list[DealOut])
def list_deals(stage: str | None = None, user_id: int | None = None, db: Session = Depends(get_db), user: User = Depends(current_user)):
    query = _scoped(db, user)
    if stage:
        query = query.where(Deal.stage.in_(stage.split(",")))
    if user_id:
        query = query.where(Deal.user_id == user_id)
    return [present(d, user) for d in db.scalars(query.order_by(Deal.updated_at.desc()).limit(400)).unique()]


@router.get("/{deal_id}", response_model=DealOut)
def get_deal(deal_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return present(_deal(db, user, deal_id), user)


@router.post("", response_model=DealOut, status_code=201)
def create_deal(body: DealIn, db: Session = Depends(get_db), user: User = Depends(require("deals.edit"))):
    buyer = visible(db, user, body.buyer_id)
    prop = get_or_404(db, Property, body.property_id, "Property")
    if body.stage not in DEAL_STAGES or body.stage in ("closed", "lost"):
        raise bad_request("A new deal starts as an open deal. Close it once the paperwork is done.")
    if prop.status in ("sold", "rented", "inactive", "expired"):
        raise conflict(f"{prop.title} is {prop.status.replace('_', ' ')}, so a new deal cannot be opened on it")
    if prop.owner_id and prop.owner_id == buyer.id:
        raise bad_request("The buyer is the owner of this property")
    if body.brokerage_mode == "percent" and body.brokerage_value > 100:
        raise bad_request("Brokerage percent cannot be more than 100")
    check_assignee(db, user, body.user_id, None)
    open_deal = db.scalar(select(Deal).where(
        Deal.buyer_id == buyer.id, Deal.property_id == prop.id, Deal.stage.not_in(["closed", "lost"])))
    if open_deal:
        raise conflict(f"{buyer.name} already has an open deal on this property ({open_deal.code})")
    deal = Deal(
        **body.model_dump(exclude={"asking_price", "seller_id", "user_id"}),
        code=codes.next_code(db, Deal, "deal"),
        asking_price=body.asking_price or prop.effective_price,
        seller_id=body.seller_id or prop.owner_id,
        user_id=body.user_id or buyer.assigned_to_id or user.id,
    )
    db.add(deal)
    db.flush()
    timeline.log(db, user, "deal", f"Deal {deal.code} opened for {prop.title}", buyer.id, property_id=prop.id)
    timeline.advance(db, user, buyer.id, "negotiation" if body.stage in ("negotiation", "token", "booked") else "shared")
    audit.record(db, user, "create", "deal", deal.id, code=deal.code)
    db.commit()
    db.refresh(deal)
    return present(deal, user)


@router.patch("/{deal_id}", response_model=DealOut)
def update_deal(deal_id: int, body: DealPatch, db: Session = Depends(get_db), user: User = Depends(require("deals.edit"))):
    deal = _deal(db, user, deal_id)
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(Deal, changes)
    check_assignee(db, user, changes.get("user_id"), deal.user_id)
    if any(changes.get(key, getattr(deal, key)) != getattr(deal, key) for key in ("buyer_id", "property_id")):
        if deal.stage not in EARLY_STAGES:
            raise bad_request("The buyer and property are fixed once negotiation starts. Open a new deal instead.")
        visible(db, user, changes.get("buyer_id", deal.buyer_id))
        get_or_404(db, Property, changes.get("property_id", deal.property_id), "Property")
    for key in ("seller_id", "partner_id"):
        if changes.get(key):
            get_or_404(db, Contact, changes[key], "Contact")
    stage = changes.get("stage") if changes.get("stage") != deal.stage else None
    if stage and stage not in DEAL_STAGES:
        raise bad_request("Unknown deal stage")
    if stage == "lost" and not (changes.get("lost_reason") or deal.lost_reason):
        raise bad_request("Please give a reason before marking a deal as lost")
    if stage and deal.stage in ("closed", "lost"):
        raise bad_request(f"This deal is already {deal.stage}. Open a new deal instead of reopening it.")
    if stage in ("token", "booked", "closed") and deal.property.status in ("sold", "rented"):
        raise conflict(f"{deal.property.title} is already {deal.property.status}. It cannot be booked again.")
    merged = {k: changes.get(k, getattr(deal, k)) for k in ("brokerage_mode", "brokerage_value", "token_amount", "booking_amount", "final_amount")}
    if merged["brokerage_mode"] == "percent" and (merged["brokerage_value"] or 0) > 100:
        raise bad_request("Brokerage percent cannot be more than 100")
    final = merged["final_amount"]
    for label, key in (("Token", "token_amount"), ("Booking", "booking_amount")):
        if final and merged[key] and merged[key] > final:
            raise bad_request(f"{label} amount cannot be more than the final deal amount")
    for key, value in changes.items():
        setattr(deal, key, value)
    db.flush()
    db.refresh(deal)

    if stage and stage != "lost":
        timeline.log(db, user, "deal", f"Deal {deal.code} moved to {stage}", deal.buyer_id, property_id=deal.property_id)
        if stage in STAGE_TO_PROPERTY:
            property_svc.apply_update(db, deal.property, {"status": STAGE_TO_PROPERTY[stage]}, user)
    if stage == "closed":
        deal.closed_at = deal.closed_at or now()
        deal.final_amount = deal.final_amount or deal.asking_price
        sold = "sold" if deal.property.transaction == "sale" else "rented"
        property_svc.apply_update(db, deal.property, {"status": sold}, user)
        timeline.advance(db, user, deal.buyer_id, "converted")
        deal.buyer.status = "converted"
        notify.push_owners(db, f"Deal closed: {deal.code}", f"{deal.property.title} with {deal.buyer.name}", f"/deals/{deal.id}", "deal")
    if stage == "lost" and deal.property.status in ("negotiation", "on_hold"):
        property_svc.apply_update(db, deal.property, {"status": "available"}, user)

    audit.record(db, user, "update", "deal", deal.id, **changes)
    db.commit()
    db.refresh(deal)
    return present(deal, user)


@router.get("/{deal_id}/offers", response_model=list[OfferOut])
def offers(deal_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return _deal(db, user, deal_id).offers


@router.post("/{deal_id}/offers", response_model=OfferOut, status_code=201)
def add_offer(deal_id: int, body: OfferIn, db: Session = Depends(get_db), user: User = Depends(require("deals.edit"))):
    deal = _deal(db, user, deal_id)
    offer = Negotiation(deal_id=deal.id, user_id=user.id, **body.model_dump())
    db.add(offer)
    if deal.stage in ("interested", "shared", "visited"):
        deal.stage = "negotiation"
    timeline.log(db, user, "negotiation", f"{body.party.title()} offered ₹{body.amount:,.0f}", deal.buyer_id, property_id=deal.property_id)
    audit.record(db, user, "offer", "deal", deal.id, party=body.party, amount=body.amount)
    db.commit()
    db.refresh(offer)
    return offer


@router.patch("/{deal_id}/offers/{offer_id}", response_model=OfferOut)
def update_offer(deal_id: int, offer_id: int, body: OfferPatch, db: Session = Depends(get_db), user: User = Depends(require("deals.edit"))):
    deal = _deal(db, user, deal_id)
    return _patch_child(db, user, Negotiation, "offer", deal.id, offer_id, body)


@router.get("/{deal_id}/payments", response_model=list[PaymentOut])
def payments(deal_id: int, db: Session = Depends(get_db), user: User = Depends(require("finance.view"))):
    return db.scalars(select(Payment).where(Payment.deal_id == deal_id).order_by(Payment.received_on.desc())).all()


@router.post("/{deal_id}/payments", response_model=PaymentOut, status_code=201)
def add_payment(deal_id: int, body: PaymentIn, db: Session = Depends(get_db), user: User = Depends(require("finance.edit"))):
    deal = get_or_404(db, Deal, deal_id, "Deal")
    if body.received_on > now().date():
        raise bad_request("Payment date cannot be in the future")
    payment = Payment(deal_id=deal.id, user_id=user.id, **body.model_dump())
    db.add(payment)
    audit.record(db, user, "payment", "deal", deal.id, kind=body.kind, amount=body.amount)
    db.commit()
    db.refresh(payment)
    return payment


@router.patch("/{deal_id}/payments/{payment_id}", response_model=PaymentOut)
def update_payment(deal_id: int, payment_id: int, body: PaymentPatch, db: Session = Depends(get_db), user: User = Depends(require("finance.edit"))):
    return _patch_child(db, user, Payment, "payment", deal_id, payment_id, body)
