"""Replay safe writes.

The web client queues changes while offline and replays them later. Every
queued write carries an Idempotency-Key header, so a request that reaches
the server twice is applied once and the original response is returned.
"""

import json

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.core.database import SessionLocal
from app.models.system import IdempotencyRecord

_WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class IdempotencyMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        key = request.headers.get("idempotency-key")
        if request.method not in _WRITE_METHODS or not key:
            return await call_next(request)

        with SessionLocal() as db:
            saved = db.get(IdempotencyRecord, key)
            if saved:
                return Response(
                    content=saved.body,
                    status_code=saved.status_code,
                    media_type="application/json",
                    headers={"idempotent-replay": "true"},
                )

        response = await call_next(request)
        body = b"".join([chunk async for chunk in response.body_iterator])

        if response.status_code < 500:
            with SessionLocal() as db:
                db.merge(IdempotencyRecord(key=key, status_code=response.status_code, body=body.decode() or json.dumps(None)))
                db.commit()

        return Response(
            content=body,
            status_code=response.status_code,
            headers=dict(response.headers),
            media_type=response.media_type,
        )
