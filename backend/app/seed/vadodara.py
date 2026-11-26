"""Starting locality master for Vadodara.

These are suggested entries with approximate coordinates and PIN codes.
The owner can add, edit, merge, deactivate and regroup them from Settings.
Aliases hold Gujarati and Hindi spellings so the voice assistant can
recognise areas spoken in any of the three languages.
"""

CITY = {"name": "Vadodara", "state": "Gujarat", "lat": 22.3072, "lng": 73.1812, "is_default": True}

# name, zone, pincode, lat, lng, aliases, price tier (1 premium, 2 mid, 3 value)
LOCALITIES: list[tuple[str, str, str, float, float, list[str], int]] = [
    ("Alkapuri", "Central", "390007", 22.3095, 73.1700, ["અલકાપુરી", "अलकापुरी"], 1),
    ("Sayajigunj", "Central", "390020", 22.3151, 73.1810, ["સયાજીગંજ", "सयाजीगंज"], 1),
    ("Fatehgunj", "Central", "390002", 22.3260, 73.1850, ["ફતેહગંજ", "फतेहगंज"], 2),
    ("Karelibaug", "Central", "390018", 22.3200, 73.2050, ["કારેલીબાગ", "कारेलीबाग"], 2),
    ("Raopura", "Central", "390001", 22.3000, 73.2040, ["રાવપુરા", "रावपुरा"], 2),
    ("Dandia Bazar", "Central", "390001", 22.2990, 73.1970, ["દાંડિયા બજાર", "दांडिया बाजार"], 2),
    ("Mandvi", "Central", "390006", 22.3010, 73.2100, ["માંડવી", "मांडवी"], 3),
    ("Pratapgunj", "Central", "390002", 22.3170, 73.1890, ["પ્રતાપગંજ", "प्रतापगंज"], 2),
    ("Nizampura", "Central", "390002", 22.3380, 73.1810, ["નિઝામપુરા", "निज़ामपुरा", "निजामपुरा"], 2),
    ("Akota", "Central", "390020", 22.2920, 73.1680, ["અકોટા", "अकोटा"], 1),
    ("Gotri", "West", "390021", 22.3180, 73.1380, ["ગોત્રી", "गोत्री"], 2),
    ("Bhayli", "West", "391410", 22.2960, 73.1170, ["ભાયલી", "भायली"], 2),
    ("Sevasi", "West", "391101", 22.3150, 73.1150, ["સેવાસી", "सेवासी"], 2),
    ("Vasna-Bhayli Road", "West", "390015", 22.2980, 73.1350, ["vasna bhayli", "વાસણા ભાયલી", "वासणा भायली"], 1),
    ("Old Padra Road", "West", "390015", 22.2930, 73.1600, ["padra road", "પાદરા રોડ", "पादरा रोड"], 1),
    ("New Alkapuri", "West", "390021", 22.3100, 73.1450, ["ન્યૂ અલકાપુરી", "न्यू अलकापुरी"], 1),
    ("Sun Pharma Road", "West", "390012", 22.2850, 73.1500, ["sun pharma", "સન ફાર્મા", "सन फार्मा"], 1),
    ("Atladara", "West", "390012", 22.2700, 73.1600, ["અટલાદરા", "अटलादरा"], 2),
    ("Kalali", "West", "390012", 22.2780, 73.1520, ["કલાલી", "कलाली"], 2),
    ("Laxmipura", "West", "390021", 22.3350, 73.1480, ["લક્ષ્મીપુરા", "लक्ष्मीपुरा"], 2),
    ("Sama", "North", "390024", 22.3450, 73.1900, ["સમા", "समा"], 2),
    ("Sama-Savli Road", "North", "390024", 22.3550, 73.1980, ["sama savli", "સમા સાવલી", "समा सावली"], 2),
    ("Harni", "North", "390022", 22.3420, 73.2120, ["હરણી", "हरणी", "हरनी"], 2),
    ("New VIP Road", "North", "390022", 22.3300, 73.2150, ["vip road", "વીઆઈપી રોડ", "वीआईपी रोड"], 2),
    ("Chhani", "North", "391740", 22.3650, 73.1700, ["છાણી", "छाणी", "छानी"], 3),
    ("TP 13", "North", "390024", 22.3500, 73.1800, ["tp13", "ટીપી 13", "टीपी 13"], 2),
    ("Waghodia Road", "East", "390019", 22.2950, 73.2350, ["waghodia", "વાઘોડિયા", "वाघोडिया"], 3),
    ("Ajwa Road", "East", "390019", 22.3150, 73.2300, ["ajwa", "આજવા", "आजवा"], 3),
    ("VIP Road Extension", "East", "390022", 22.3350, 73.2250, ["વીઆઈપી એક્સટેન્શન"], 3),
    ("Kapurai", "East", "390025", 22.2700, 73.2350, ["કપુરાઈ", "कपुराई"], 3),
    ("Sardar Estate", "East", "390019", 22.3050, 73.2250, ["સરદાર એસ્ટેટ", "सरदार एस्टेट"], 3),
    ("Manjalpur", "South", "390011", 22.2650, 73.1900, ["માંજલપુર", "मांजलपुर"], 2),
    ("Makarpura", "South", "390010", 22.2550, 73.1850, ["મકરપુરા", "मकरपुरा"], 3),
    ("Maneja", "South", "390013", 22.2450, 73.1950, ["માણેજા", "माणेजा"], 3),
    ("Tarsali", "South", "390009", 22.2600, 73.2100, ["તરસાલી", "तरसाली"], 3),
    ("Darbar Chokdi", "South", "390011", 22.2700, 73.1850, ["દરબાર ચોકડી", "दरबार चौकड़ी"], 2),
    ("GIDC Makarpura", "South", "390010", 22.2450, 73.1780, ["gidc", "જીઆઈડીસી", "जीआईडीसी"], 3),
]

CATEGORIES: list[tuple[str, str, bool]] = [
    ("Residential Apartment", "residential", True),
    ("Independent House", "residential", True),
    ("Villa / Bungalow", "residential", True),
    ("Builder Floor", "residential", True),
    ("Residential Plot", "land", False),
    ("Commercial Shop", "commercial", False),
    ("Office Space", "commercial", False),
    ("Showroom", "commercial", False),
    ("Commercial Building", "commercial", False),
    ("Industrial Property", "industrial", False),
    ("Agricultural Land", "land", False),
]

TEMPLATES: list[tuple[str, str, str]] = [
    ("welcome", "marketing", "Namaste {{name}}, thank you for reaching {{company}}. {{agent}} will help you find the right property in Vadodara."),
    ("enquiry_received", "utility", "Hi {{name}}, we have your enquiry. Expect a call from {{agent}} shortly."),
    ("visit_confirmation", "utility", "Hi {{name}}, your site visit is confirmed. {{agent}} from {{company}} will meet you at the location."),
    ("visit_reminder", "utility", "Hi {{name}}, a gentle reminder about your site visit today. Reply here if you need to reschedule."),
    ("follow_up", "marketing", "Hi {{name}}, {{agent}} here from {{company}}. Did you get a chance to think about the properties we shared?"),
    ("booking_update", "utility", "Hi {{name}}, your booking is moving ahead. {{agent}} will share the next steps today."),
]
