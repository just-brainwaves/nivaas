"""Thin client for the official Meta WhatsApp Cloud API.

When no token is configured the client runs in sandbox mode: messages are
stored and marked as sent locally, so the whole inbox works during setup.
"""

import logging
import uuid
from dataclasses import dataclass

import httpx

from app.core.config import settings

log = logging.getLogger("nivaas.whatsapp")


@dataclass
class SendResult:
    ok: bool
    wa_id: str
    status: str
    error: str = ""


def is_live() -> bool:
    return bool(settings.whatsapp_token and settings.whatsapp_phone_id)


def _endpoint() -> str:
    return f"https://graph.facebook.com/{settings.whatsapp_api_version}/{settings.whatsapp_phone_id}/messages"


def _international(phone: str) -> str:
    return phone if len(phone) > 10 else f"91{phone}"


def _post(payload: dict) -> SendResult:
    if not is_live():
        return SendResult(True, f"sandbox.{uuid.uuid4().hex[:16]}", "sent")
    try:
        response = httpx.post(
            _endpoint(), json=payload, timeout=15,
            headers={"Authorization": f"Bearer {settings.whatsapp_token}"},
        )
        data = response.json()
        if response.status_code >= 400:
            message = data.get("error", {}).get("message", "WhatsApp rejected the message")
            return SendResult(False, "", "failed", message)
        return SendResult(True, data["messages"][0]["id"], "sent")
    except (httpx.HTTPError, KeyError, ValueError) as error:
        log.warning("WhatsApp send failed: %s", error)
        return SendResult(False, "", "failed", "Could not reach WhatsApp. The message was saved and can be retried.")


def send_text(phone: str, body: str) -> SendResult:
    return _post({
        "messaging_product": "whatsapp",
        "to": _international(phone),
        "type": "text",
        "text": {"body": body, "preview_url": True},
    })


def send_template(phone: str, name: str, language: str, params: list[str]) -> SendResult:
    return _post({
        "messaging_product": "whatsapp",
        "to": _international(phone),
        "type": "template",
        "template": {
            "name": name,
            "language": {"code": language},
            "components": [{"type": "body", "parameters": [{"type": "text", "text": p} for p in params]}],
        },
    })
