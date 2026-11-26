"""Words that signal each intent in English, Hindi and Gujarati.

Includes common loanwords the way people actually speak them, for example
ફોલોઅપ, साइट विजिट or "property" typed in Latin script inside a Gujarati sentence.
Order matters: actions are checked before questions.
"""

import re

INTENTS: list[tuple[str, list[str]]] = [
    ("create_reminder", [
        "remind", "reminder", "set a follow", "schedule a follow", "schedule follow",
        "याद दिला", "रिमाइंडर", "याद करा",
        "યાદ કરાવ", "યાદ અપાવ", "રિમાઇન્ડર",
    ]),
    ("draft_whatsapp", [
        "whatsapp", "draft a message", "send message", "message to",
        "व्हाट्सएप", "वॉट्सऐप", "मैसेज भेज", "संदेश",
        "વોટ્સએપ", "વૉટ્સએપ", "મેસેજ મોકલ", "સંદેશ",
    ]),
    ("match_buyers", [
        "buyers for", "find buyer", "match buyer", "who will buy", "interested buyer",
        "खरीदार ढूंढ", "खरीदार खोज", "ग्राहक ढूंढ", "बायर ढूंढ",
        "ખરીદનાર શોધ", "બાયર શોધ", "ગ્રાહક શોધ", "બાયર્સ શોધ",
    ]),
    ("compare_months", [
        "compare", "versus", "vs last", "than last month",
        "तुलना", "मुकाबले",
        "સરખામણી", "સરખાવ",
    ]),
    ("pending_brokerage", [
        "brokerage", "commission", "outstanding", "receivable", "payment due",
        "ब्रोकरेज", "कमीशन", "बकाया",
        "બ્રોકરેજ", "કમિશન", "બાકી રકમ", "ઉઘરાણી",
    ]),
    ("pending_followups", [
        "follow up", "follow-up", "followup", "pending call", "overdue",
        "फॉलो-अप", "फॉलोअप", "फॉलो अप",
        "ફોલોઅપ", "ફોલો-અપ", "ફોલો અપ",
    ]),
    ("visits", [
        "site visit", "visits", "visit", "showing",
        "साइट विजिट", "विजिट", "दौरा",
        "સાઇટ વિઝિટ", "વિઝિટ", "મુલાકાત",
    ]),
    ("demand_by_area", [
        "most buyers", "demand", "which area", "which locality", "hot area", "where are buyers",
        "सबसे ज्यादा खरीदार", "किस इलाके", "किस एरिया", "मांग",
        "સૌથી વધુ બાયર્સ", "કયા વિસ્તાર", "કયા એરિયા", "માંગ",
    ]),
    ("team_performance", [
        "performance", "top performer", "best employee", "leaderboard", "who closed",
        "प्रदर्शन", "सबसे अच्छा कर्मचारी", "टॉप",
        "પ્રદર્શન", "શ્રેષ્ઠ કર્મચારી", "ટોપ",
    ]),
    ("deals_summary", [
        "deals", "sold", "closed", "sales", "how many deal",
        "सौदे", "डील", "बिक", "बेची",
        "સોદા", "ડીલ", "વેચાઈ", "વેચાયા", "વેચાણ",
    ]),
    ("business_summary", [
        "summary", "how is business", "overview", "status of business", "report",
        "सारांश", "बिज़नेस कैसा", "रिपोर्ट",
        "સારાંશ", "ધંધો કેવો", "રિપોર્ટ", "બિઝનેસ",
    ]),
    ("property_search", [
        "show", "property", "properties", "flat", "flats", "apartment", "bhk", "available", "list",
        "प्रॉपर्टी", "प्रोपर्टी", "फ्लैट", "दिखाओ", "दिखाइए", "मकान",
        "પ્રોપર્ટી", "પ્રૉપર્ટી", "ફ્લેટ", "બતાવો", "બતાવ", "મકાન",
    ]),
    ("help", ["help", "what can you do", "मदद", "क्या कर सकते", "મદદ", "શું કરી શકો"]),
]

PERIODS: dict[str, list[str]] = {
    "today": ["today", "आज", "આજે", "aaje", "aaj"],
    "tomorrow": ["tomorrow", "कल", "આવતીકાલે", "કાલે", "kale", "kal"],
    "this_week": ["this week", "इस हफ्ते", "इस सप्ताह", "આ અઠવાડિયે", "આ સપ્તાહ"],
    "last_month": ["last month", "previous month", "पिछले महीने", "ગયા મહિને", "ગયા મહિનાના"],
    "this_month": ["this month", "इस महीने", "આ મહિને", "આ મહિનામાં", "is mahine"],
}

UNDER = ["under", "below", "less than", "upto", "up to", "within", "से कम", "तक", "के अंदर", "થી ઓછી", "થી ઓછા", "સુધી", "ની અંદર"]
ABOVE = ["above", "over", "more than", "से ज्यादा", "से अधिक", "થી વધુ", "થી ઉપર"]

RENT = ["rent", "rental", "lease", "किराए", "किराया", "ભાડે", "ભાડું"]
NEWEST = ["new property", "latest property", "newest", "नई प्रॉपर्टी", "नई प्रोपर्टी", "નવી પ્રોપર્ટી", "નવી પ્રૉપર્ટી"]


def contains(text: str, word: str) -> bool:
    """Latin words must start at a word boundary, Indic words match as substrings.

    Indic vowel signs break regex word boundaries, so substring matching is the
    reliable choice there. Latin words need the boundary so that "kal" does not
    fire inside "Kalali".
    """
    if word.isascii():
        return re.search(rf"(?<![a-z]){re.escape(word)}", text) is not None
    return word in text


def any_of(text: str, words: list[str]) -> bool:
    return any(contains(text, word) for word in words)
