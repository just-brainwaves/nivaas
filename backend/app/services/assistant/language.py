"""Script based language detection with support for romanised Hindi and Gujarati."""

import re

_GUJARATI = re.compile(r"[઀-૿]")
_DEVANAGARI = re.compile(r"[ऀ-ॿ]")
_DIGITS = str.maketrans("૦૧૨૩૪૫૬૭૮૯०१२३४५६७८९", "01234567890123456789")

_ROMAN_HINDI = {"kitne", "kitni", "kitna", "dikhao", "batao", "hai", "hain", "kaun", "kal", "aaj", "mahine", "wale", "kya", "sabse", "zyada"}
_ROMAN_GUJARATI = {"ketla", "ketli", "batavo", "chhe", "che", "kaya", "aaje", "kale", "mahine", "vadhu", "sauthi", "bakī", "baki"}

SUPPORTED = ("en", "hi", "gu")


def normalize_digits(text: str) -> str:
    return text.translate(_DIGITS)


def detect(text: str, hint: str | None = None) -> str:
    gujarati = len(_GUJARATI.findall(text))
    hindi = len(_DEVANAGARI.findall(text))
    if gujarati or hindi:
        return "gu" if gujarati >= hindi else "hi"
    words = set(re.findall(r"[a-z]+", text.lower()))
    gu_hits, hi_hits = len(words & _ROMAN_GUJARATI), len(words & _ROMAN_HINDI)
    if gu_hits > hi_hits and gu_hits >= 1:
        return "gu"
    if hi_hits >= 2:
        return "hi"
    return hint if hint in SUPPORTED else "en"


def locale(lang: str) -> str:
    return {"gu": "gu-IN", "hi": "hi-IN"}.get(lang, "en-IN")
