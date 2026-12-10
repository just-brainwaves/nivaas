"""Thin OpenAI client over httpx: streaming chat with tools, structured JSON, and speech to text.

The model name lives in settings (OPENAI_MODEL) so it can be swapped without a deploy of code.
"""

import json
import logging
from collections.abc import Iterator

import httpx

from app.core.config import settings

log = logging.getLogger("nivaas.ai")


class AiUnavailable(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.openai_api_key)


def _headers() -> dict:
    return {"Authorization": f"Bearer {settings.openai_api_key}"}


def _client() -> httpx.Client:
    return httpx.Client(base_url=settings.openai_base_url, headers=_headers(), timeout=httpx.Timeout(90, connect=10))


def _fail(error: Exception, response: httpx.Response | None = None) -> AiUnavailable:
    detail = ""
    if response is not None:
        try:
            detail = response.json().get("error", {}).get("message", "")
        except ValueError:
            detail = response.text[:200]
    log.warning("OpenAI call failed: %s %s", error, detail)
    return AiUnavailable(detail or "The AI service did not respond. Please try again.")


def stream_chat(messages: list[dict], tools: list[dict] | None = None, model: str | None = None) -> Iterator[dict]:
    """Yields {"text": delta} while the answer streams, then one {"tool_calls": [...], "finish": reason}."""
    if not is_configured():
        raise AiUnavailable("Vaastu AI is not set up yet. Add OPENAI_API_KEY on the server.")
    body: dict = {"model": model or settings.openai_model, "messages": messages, "stream": True}
    if tools:
        body["tools"] = tools
        body["parallel_tool_calls"] = True
        # Luna models only accept function tools on chat completions with reasoning switched off
        body["reasoning_effort"] = settings.openai_reasoning_effort
    calls: dict[int, dict] = {}
    finish = None
    try:
        with _client() as client, client.stream("POST", "/chat/completions", json=body) as response:
            if response.status_code >= 400:
                response.read()
                raise _fail(httpx.HTTPStatusError("bad status", request=response.request, response=response), response)
            for line in response.iter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                chunk = json.loads(data)
                for choice in chunk.get("choices", []):
                    delta = choice.get("delta") or {}
                    if delta.get("content"):
                        yield {"text": delta["content"]}
                    for call in delta.get("tool_calls") or []:
                        slot = calls.setdefault(call["index"], {"id": "", "name": "", "arguments": ""})
                        slot["id"] = call.get("id") or slot["id"]
                        fn = call.get("function") or {}
                        slot["name"] += fn.get("name") or ""
                        slot["arguments"] += fn.get("arguments") or ""
                    finish = choice.get("finish_reason") or finish
    except httpx.HTTPError as error:
        raise _fail(error) from error
    yield {"tool_calls": [calls[i] for i in sorted(calls)], "finish": finish}


def json_reply(system: str, user: str, schema: dict, name: str = "result") -> dict:
    """One shot structured output that always matches the given JSON schema."""
    if not is_configured():
        raise AiUnavailable("Vaastu AI is not set up yet. Add OPENAI_API_KEY on the server.")
    body = {
        "model": settings.openai_model,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "response_format": {"type": "json_schema", "json_schema": {"name": name, "strict": True, "schema": schema}},
    }
    response = None
    try:
        with _client() as client:
            response = client.post("/chat/completions", json=body)
            response.raise_for_status()
            return json.loads(response.json()["choices"][0]["message"]["content"])
    except (httpx.HTTPError, KeyError, ValueError) as error:
        raise _fail(error, response) from error


def text_reply(system: str, user: str) -> str:
    if not is_configured():
        raise AiUnavailable("Vaastu AI is not set up yet. Add OPENAI_API_KEY on the server.")
    body = {"model": settings.openai_model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    response = None
    try:
        with _client() as client:
            response = client.post("/chat/completions", json=body)
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"].strip()
    except (httpx.HTTPError, KeyError, ValueError) as error:
        raise _fail(error, response) from error


def transcribe(audio: bytes, filename: str, content_type: str, lang: str | None = None) -> dict:
    if not is_configured():
        raise AiUnavailable("Voice is not set up")
    data = {"model": settings.openai_transcribe_model}
    if lang in ("en", "hi", "gu"):
        data["language"] = lang
    response = None
    try:
        with _client() as client:
            response = client.post("/audio/transcriptions", data=data, files={"file": (filename, audio, content_type)})
            response.raise_for_status()
            return {"text": response.json().get("text", ""), "language": lang or ""}
    except (httpx.HTTPError, ValueError) as error:
        raise _fail(error, response) from error
