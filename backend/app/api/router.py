from fastapi import APIRouter

from app.api.routes import (
    ai, analytics, assistant, auth, contacts, deals, followups, leads, locations,
    matching, media, properties, system, users, visits, voice, whatsapp,
)

api = APIRouter(prefix="/api")

for module in (
    ai, auth, users, locations, properties, contacts, matching, leads, followups,
    visits, deals, analytics, whatsapp, assistant, system, voice, media,
):
    api.include_router(module.router)
