from app.services.assistant.lexicon import INTENTS, contains


def classify(text: str) -> str | None:
    """Return the first intent whose signal words appear in the sentence."""
    lowered = text.lower()
    best: tuple[int, int, str] | None = None
    for order, (intent, words) in enumerate(INTENTS):
        hits = sum(1 for word in words if contains(lowered, word))
        if hits and intent.startswith(("create_", "draft_")):
            return intent
        if hits and (best is None or (hits, -order) > (best[0], -best[1])):
            best = (hits, order, intent)
    return best[2] if best else None
