from fastapi import APIRouter

from app.api.routes import (
    analytics, assistant, auth, contacts, deals, followups, leads, locations,
    matching, properties, system, users, visits, whatsapp,
)

api = APIRouter(prefix="/api")

for module in (
    auth, users, locations, properties, contacts, matching, leads, followups,
    visits, deals, analytics, whatsapp, assistant, system,
):
    api.include_router(module.router)
