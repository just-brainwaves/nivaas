"""Sarvam AI voice layer for Indian languages.

Speech to text turns the owner's voice into text, text to speech reads the
reply back. Audio is processed in memory and never written to disk.
Model names live in settings so they can be updated without code changes.
"""

import logging

import httpx

from app.core.config import settings
from app.services.assistant.language import locale

log = logging.getLogger("nivaas.sarvam")


class VoiceUnavailable(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.sarvam_api_key)


def _headers() -> dict:
    return {"api-subscription-key": settings.sarvam_api_key or ""}


def transcribe(audio: bytes, filename: str, content_type: str, lang: str | None = None) -> dict:
    if not is_configured():
        raise VoiceUnavailable("Sarvam is not configured")
    data = {"model": settings.sarvam_stt_model, "language_code": locale(lang) if lang else "unknown"}
    try:
        response = httpx.post(
            f"{settings.sarvam_base_url}/speech-to-text",
            headers=_headers(), data=data, files={"file": (filename, audio, content_type)}, timeout=40,
        )
        response.raise_for_status()
        body = response.json()
        return {"text": body.get("transcript", ""), "language": (body.get("language_code") or "")[:2]}
    except (httpx.HTTPError, ValueError) as error:
        log.warning("Sarvam transcription failed: %s", error)
        raise VoiceUnavailable(str(error)) from error


def speak(text: str, lang: str) -> str:
    """Returns base64 encoded WAV audio."""
    if not is_configured():
        raise VoiceUnavailable("Sarvam is not configured")
    payload = {
        "text": text[:1500],
        "target_language_code": locale(lang),
        "model": settings.sarvam_tts_model,
        "speaker": settings.sarvam_tts_speaker,
    }
    try:
        response = httpx.post(f"{settings.sarvam_base_url}/text-to-speech", headers=_headers(), json=payload, timeout=40)
        response.raise_for_status()
        return response.json()["audios"][0]
    except (httpx.HTTPError, ValueError, KeyError, IndexError) as error:
        log.warning("Sarvam speech failed: %s", error)
        raise VoiceUnavailable(str(error)) from error
