"""Every sentence the assistant can say, in English, Hindi and Gujarati."""

PERIODS = {
    "today": {"en": "today", "hi": "आज", "gu": "આજે"},
    "tomorrow": {"en": "tomorrow", "hi": "कल", "gu": "આવતીકાલે"},
    "this_week": {"en": "this week", "hi": "इस हफ्ते", "gu": "આ અઠવાડિયે"},
    "this_month": {"en": "this month", "hi": "इस महीने", "gu": "આ મહિને"},
    "last_month": {"en": "last month", "hi": "पिछले महीने", "gu": "ગયા મહિને"},
}

UNITS = {
    "crore": {"en": "Cr", "hi": "करोड़", "gu": "કરોડ"},
    "lakh": {"en": "lakh", "hi": "लाख", "gu": "લાખ"},
}

P = {
    "property.none": {
        "en": "I could not find any available property{area} with those filters. Try a wider budget or nearby areas.",
        "hi": "इन शर्तों पर{area} कोई उपलब्ध प्रॉपर्टी नहीं मिली। बजट या आसपास के इलाके बढ़ाकर देखें।",
        "gu": "આ શરતો મુજબ{area} કોઈ ઉપલબ્ધ પ્રોપર્ટી મળી નથી. બજેટ અથવા નજીકના વિસ્તાર વધારીને જુઓ.",
    },
    "property.found": {
        "en": "I found {count} available properties{area}. The most affordable starts at {cheapest}.",
        "hi": "{area}{count} उपलब्ध प्रॉपर्टी मिलीं। सबसे किफायती {cheapest} से शुरू होती है।",
        "gu": "{area}{count} ઉપલબ્ધ પ્રોપર્ટી મળી. સૌથી ઓછી કિંમત {cheapest}થી શરૂ થાય છે.",
    },
    "property.found_one": {
        "en": "I found 1 available property{area}, priced at {cheapest}.",
        "hi": "{area}1 उपलब्ध प्रॉपर्टी मिली, कीमत {cheapest}।",
        "gu": "{area}1 ઉપલબ્ધ પ્રોપર્ટી મળી, કિંમત {cheapest}.",
    },
    "area.in": {"en": " in {name}", "hi": "{name} में ", "gu": "{name} માં "},
    "demand.top": {
        "en": "{top} leads buyer demand with {count} active requirements. Next come {others}.",
        "hi": "खरीदारों की सबसे ज्यादा मांग {top} में है, कुल {count} सक्रिय जरूरतें। उसके बाद {others}।",
        "gu": "સૌથી વધુ બાયર્સ {top} માં છે, કુલ {count} સક્રિય જરૂરિયાતો. ત્યાર પછી {others}.",
    },
    "demand.none": {
        "en": "There are no active buyer requirements yet.",
        "hi": "अभी कोई सक्रिय खरीदार जरूरत दर्ज नहीं है।",
        "gu": "હજી કોઈ સક્રિય બાયર જરૂરિયાત નોંધાયેલી નથી.",
    },
    "deals.some": {
        "en": "{period_cap}, {count} deals closed worth {value}, with {brokerage} in brokerage.",
        "hi": "{period} {count} सौदे पूरे हुए, कुल कीमत {value} और ब्रोकरेज {brokerage}।",
        "gu": "{period} {count} સોદા પૂરા થયા, કુલ કિંમત {value} અને બ્રોકરેજ {brokerage}.",
    },
    "deals.none": {
        "en": "No deals have closed {period} so far.",
        "hi": "{period} अभी तक कोई सौदा पूरा नहीं हुआ।",
        "gu": "{period} હજી સુધી કોઈ સોદો પૂરો થયો નથી.",
    },
    "followups.some": {
        "en": "{count} follow ups are overdue across {people} team members. {top} has the most with {n}.",
        "hi": "{people} कर्मचारियों के कुल {count} फॉलो-अप बाकी हैं। सबसे ज्यादा {top} के पास हैं, {n}।",
        "gu": "{people} કર્મચારીઓના કુલ {count} ફોલોઅપ બાકી છે. સૌથી વધુ {top} પાસે છે, {n}.",
    },
    "followups.none": {
        "en": "Good news, no follow ups are overdue.",
        "hi": "बढ़िया, कोई फॉलो-अप बाकी नहीं है।",
        "gu": "સરસ, કોઈ ફોલોઅપ બાકી નથી.",
    },
    "visits.some": {
        "en": "There are {count} site visits {period}.",
        "hi": "{period} {count} साइट विजिट हैं।",
        "gu": "{period} {count} સાઇટ વિઝિટ છે.",
    },
    "visits.none": {
        "en": "No site visits are planned {period}.",
        "hi": "{period} कोई साइट विजिट तय नहीं है।",
        "gu": "{period} કોઈ સાઇટ વિઝિટ નક્કી નથી.",
    },
    "brokerage": {
        "en": "{total} in brokerage is still pending across {count} deals. You have received {received} so far.",
        "hi": "{count} सौदों पर {total} ब्रोकरेज अभी बाकी है। अब तक {received} मिल चुका है।",
        "gu": "{count} સોદા પર {total} બ્રોકરેજ હજી બાકી છે. અત્યાર સુધી {received} મળી ગયું છે.",
    },
    "compare": {
        "en": "This month: {d1} deals worth {v1} and {b1} new buyers. Last month: {d0} deals worth {v0} and {b0} new buyers. {trend}",
        "hi": "इस महीने {d1} सौदे ({v1}) और {b1} नए खरीदार। पिछले महीने {d0} सौदे ({v0}) और {b0} नए खरीदार। {trend}",
        "gu": "આ મહિને {d1} સોદા ({v1}) અને {b1} નવા બાયર્સ. ગયા મહિને {d0} સોદા ({v0}) અને {b0} નવા બાયર્સ. {trend}",
    },
    "trend.up": {"en": "Deals are up {pct}%.", "hi": "सौदे {pct}% बढ़े हैं।", "gu": "સોદા {pct}% વધ્યા છે."},
    "trend.down": {"en": "Deals are down {pct}%.", "hi": "सौदे {pct}% घटे हैं।", "gu": "સોદા {pct}% ઘટ્યા છે."},
    "trend.flat": {"en": "Deals are level.", "hi": "सौदे बराबर हैं।", "gu": "સોદા સરખા છે."},
    "match.some": {
        "en": "{count} buyers match {property} ({code}). The strongest fit is {best}.",
        "hi": "{property} ({code}) के लिए {count} खरीदार मेल खाते हैं। सबसे अच्छा मेल {best} का है।",
        "gu": "{property} ({code}) માટે {count} બાયર્સ મેળ ખાય છે. સૌથી સારો મેળ {best} નો છે.",
    },
    "match.none": {
        "en": "No active buyer matches {property} ({code}) yet.",
        "hi": "{property} ({code}) के लिए अभी कोई खरीदार मेल नहीं खाता।",
        "gu": "{property} ({code}) માટે હજી કોઈ બાયર મેળ ખાતો નથી.",
    },
    "missing.property": {
        "en": "Which property should I match? Say its code, for example PR 0012.",
        "hi": "किस प्रॉपर्टी के लिए खोजूं? उसका कोड बताइए, जैसे PR 0012।",
        "gu": "કઈ પ્રોપર્ટી માટે શોધું? તેનો કોડ કહો, જેમ કે PR 0012.",
    },
    "missing.contact": {
        "en": "Which customer is this for? Please say their name.",
        "hi": "यह किस ग्राहक के लिए है? कृपया नाम बताइए।",
        "gu": "આ કયા ગ્રાહક માટે છે? કૃપા કરી નામ કહો.",
    },
    "summary": {
        "en": "Here is the pulse: {available} properties available, {active} active leads with {hot} hot, {visits} visits in the next week and {deals} deals closed this month. Pending brokerage stands at {pending}.",
        "hi": "आज की तस्वीर: {available} प्रॉपर्टी उपलब्ध, {active} सक्रिय लीड जिनमें {hot} हॉट हैं, अगले हफ्ते {visits} विजिट और इस महीने {deals} सौदे पूरे। बकाया ब्रोकरेज {pending} है।",
        "gu": "આજની સ્થિતિ: {available} પ્રોપર્ટી ઉપલબ્ધ, {active} સક્રિય લીડ જેમાં {hot} હોટ છે, આવતા અઠવાડિયે {visits} વિઝિટ અને આ મહિને {deals} સોદા પૂરા. બાકી બ્રોકરેજ {pending} છે.",
    },
    "team": {
        "en": "{top} leads the team with {deals} closed deals.",
        "hi": "{top} टीम में सबसे आगे हैं, {deals} सौदे पूरे किए।",
        "gu": "{top} ટીમમાં સૌથી આગળ છે, {deals} સોદા પૂરા કર્યા.",
    },
    "team.none": {
        "en": "There is no team activity to rank yet.",
        "hi": "अभी रैंक करने लायक टीम गतिविधि नहीं है।",
        "gu": "હજી ક્રમ આપી શકાય એવી ટીમ પ્રવૃત્તિ નથી.",
    },
    "help": {
        "en": "I can find properties, show buyer demand by area, track deals, follow ups, site visits and brokerage, match buyers to a property, compare months, set reminders and draft WhatsApp messages. Try: Show 2 BHK in Gotri under 70 lakh.",
        "hi": "मैं प्रॉपर्टी खोज सकता हूं, इलाकेवार मांग, सौदे, फॉलो-अप, साइट विजिट और ब्रोकरेज बता सकता हूं, खरीदार मिला सकता हूं, रिमाइंडर लगा सकता हूं और व्हाट्सएप मैसेज तैयार कर सकता हूं। पूछकर देखिए: गोत्री में 70 लाख से कम के 2 BHK दिखाओ।",
        "gu": "હું પ્રોપર્ટી શોધી શકું, વિસ્તાર મુજબ માંગ, સોદા, ફોલોઅપ, સાઇટ વિઝિટ અને બ્રોકરેજ બતાવી શકું, બાયર્સ મેળવી શકું, રિમાઇન્ડર મૂકી શકું અને વોટ્સએપ મેસેજ તૈયાર કરી શકું. પૂછી જુઓ: ગોત્રીમાં 70 લાખથી ઓછા 2 BHK બતાવો.",
    },
    "unclear": {
        "en": "Sorry, I did not catch that. Could you say it again, or ask about properties, buyers, deals, visits or brokerage?",
        "hi": "माफ कीजिए, मैं समझ नहीं पाया। कृपया दोबारा कहें, या प्रॉपर्टी, खरीदार, सौदे, विजिट या ब्रोकरेज के बारे में पूछें।",
        "gu": "માફ કરશો, હું સમજી શક્યો નહીં. ફરીથી કહો, અથવા પ્રોપર્ટી, બાયર્સ, સોદા, વિઝિટ કે બ્રોકરેજ વિશે પૂછો.",
    },
    "denied": {
        "en": "That information is outside your access level, so I cannot share it.",
        "hi": "यह जानकारी आपकी अनुमति से बाहर है, इसलिए मैं इसे नहीं दिखा सकता।",
        "gu": "આ માહિતી તમારી પરવાનગીની બહાર છે, એટલે હું બતાવી શકતો નથી.",
    },
    "action.reminder": {
        "en": "I will create a {channel} follow up with {name} on {when}. Shall I go ahead?",
        "hi": "क्या मैं {name} के साथ {when} पर {channel} फॉलो-अप बना दूं? कृपया पुष्टि करें।",
        "gu": "{name} સાથે {when} એ {channel} ફોલોઅપ બનાવું? કૃપા કરી પુષ્ટિ કરો.",
    },
    "action.whatsapp": {
        "en": "Here is a draft for {name}. Review it and confirm to send.",
        "hi": "{name} के लिए मैसेज तैयार है। देखकर भेजने की पुष्टि करें।",
        "gu": "{name} માટે મેસેજ તૈયાર છે. જોઈને મોકલવાની પુષ્ટિ કરો.",
    },
    "action.done": {"en": "Done. {summary}", "hi": "हो गया। {summary}", "gu": "થઈ ગયું. {summary}"},
    "action.cancelled": {"en": "Okay, I have cancelled it.", "hi": "ठीक है, रद्द कर दिया।", "gu": "બરાબર, રદ કરી દીધું."},
    "voice.offline": {
        "en": "Voice service is not reachable right now. You can keep typing and I will answer as usual.",
        "hi": "वॉइस सेवा अभी उपलब्ध नहीं है। आप टाइप करते रहें, मैं जवाब देता रहूंगा।",
        "gu": "વોઇસ સેવા અત્યારે ઉપલબ્ધ નથી. તમે ટાઇપ કરતા રહો, હું જવાબ આપતો રહીશ.",
    },
}

SUGGESTIONS = {
    "en": ["Show 2 BHK in Gotri under 70 lakh", "Which area has the most buyers?", "Show pending brokerage", "Compare this month with last month"],
    "hi": ["इस महीने कितने सौदे पूरे हुए?", "किन कर्मचारियों के फॉलो-अप बाकी हैं?", "कल कितनी साइट विजिट हैं?", "बिज़नेस का सारांश बताओ"],
    "gu": ["આ મહિને કેટલી પ્રોપર્ટી વેચાઈ?", "કયા વિસ્તારમાં સૌથી વધુ બાયર્સ છે?", "₹70 લાખથી ઓછા 2 BHK બતાવો", "કયા કર્મચારીઓના ફોલોઅપ બાકી છે?"],
}
