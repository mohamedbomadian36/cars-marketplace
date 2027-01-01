#!/usr/bin/env python3
"""Generate the MecanoCars Amazon.nl affiliate catalogue dataset.

HONESTY MODEL
-------------
amazon.nl bot-blocks our browser (non-interactive 500) and product-page
fetch returns HTTP 403; the search index is ~290 days stale. We therefore
CANNOT verify 1000 individual products with live price/image/rating/stock,
and this generator never invents ASINs, prices, ratings, images or stock.

Two entry types:
  * type="product"  - real ASIN copied from a search-indexed Amazon.nl
                      product page (seed shortlist, 2027-01-01). Price and
                      availability are explicitly "not verified".
  * type="search"   - a real Dutch buyer search query on Amazon.nl with
                      Mohamed's affiliate tag. The buyer lands on live
                      Amazon.nl results, where price/stock/rating are
                      shown by Amazon itself. verified=false.

Upgrade path: after Mohamed opens a link on his phone and confirms the
product exists, is in stock and today's price, replace a search entry
with a product entry (real ASIN + verification date). See README.md.

Disclosure (required near the links on any page that renders these):
  "As an Amazon Associate I earn from qualifying purchases."

Usage:  python3 catalogue/generate-catalogue.py
Writes: catalogue/products.json and catalogue/products.csv
"""
import csv
import json
import os
from collections import Counter
from urllib.parse import quote_plus

TAG = "mecanocarseu-21"
GENERATED = "2027-01-01"
HERE = os.path.dirname(os.path.abspath(__file__))


def search_url(query: str) -> str:
    return f"https://www.amazon.nl/s?k={quote_plus(query)}&tag={TAG}"


def product_url(asin: str) -> str:
    return f"https://www.amazon.nl/dp/{asin}?tag={TAG}"


entries = []
seen_queries = set()


def add_search(category, subcategory, brand, query):
    key = query.strip().lower()
    if key in seen_queries:
        return
    seen_queries.add(key)
    entries.append({
        "id": f"search-{len(entries) + 1:04d}",
        "type": "search",
        "category": category,
        "subcategory": subcategory,
        "brand_or_topic": brand,
        "title": query,
        "query_nl": query,
        "affiliate_url": search_url(query),
        "asin": None,
        "price": None,
        "price_status": "shown by Amazon.nl at click time; not verified by MecanoCars",
        "availability": "shown by Amazon.nl at click time; not verified by MecanoCars",
        "verified": False,
    })


def add_product(category, title, asin, note):
    entries.append({
        "id": f"product-{asin}",
        "type": "product",
        "category": category,
        "subcategory": "Seed shortlist 2027-01-01",
        "brand_or_topic": title.split()[0],
        "title": title,
        "query_nl": None,
        "affiliate_url": product_url(asin),
        "asin": asin,
        "price": None,
        "price_status": "not verified 2027-01-01",
        "availability": "unknown; not verified 2027-01-01",
        "verified": False,
        "note": note,
    })


# ---------------------------------------------------------------- seed ASINs
# Real ASINs from search-indexed Amazon.nl product pages, final shortlist
# 2027-01-01 (~/workspace/cars-marketplace/amazon-product-final-shortlist-2027-01-01.md).
# Availability/price NOT verified (Amazon.nl blocks our browser).
SEED = [
    ("OBD2 Diagnostics", "LAUNCH CRP123E V2.0 OBD2 diagnoseapparaat", "B07QW18S12", "shortlist"),
    ("OBD2 Diagnostics", "LAUNCH Europe CRP129EVO OBD2 diagnoseapparaat", "B08697K4WH", "shortlist"),
    ("OBD2 Diagnostics", "AUTOUTLET OBD2 codelezer live data", "B0D1C5M84H", "shortlist"),
    ("OBD2 Diagnostics", "Allstric ELM327 Bluetooth OBD2 mini scanner", "B0BZ27SV9Z", "shortlist"),
    ("Mechanic Tools", "KS Tools 917.0779 doppenset 179-delig", "B00DEGW6D6", "shortlist"),
    ("Mechanic Tools", "Goodyear wielwisselset 6-delig", "B09FXZJKDH", "shortlist"),
    ("Mechanic Tools", "Amazon Basics doppenset 201-delig", "B074MFYGSF", "shortlist"),
    ("Mechanic Tools", "Stekker verwijder gereedschapset 41-delig", "B0B67SF4TG", "shortlist"),
    ("Spare Parts", "Brembo P 50 085 remblokkenset (controleer passing)", "B00A9UVZ1E", "shortlist; fitment check required"),
    ("Spare Parts", "Bosch Aerotwin ruitenwissers 3 397 014 248 (controleer passing)", "B073GCKF7Y", "shortlist; fitment check required"),
    ("Spare Parts", "febi bilstein 16084 remblokken (controleer passing)", "B006DHVYCM", "reserve; fitment check required"),
    ("Spare Parts", "Brembo P06064 remblokken achter (controleer passing)", "B00BFTVPPY", "reserve; fitment check required"),
    ("Mechanic Tools", "Amazon Basics doppenset 145-delig", "B074MH432L", "reserve"),
    ("Car Accessories", "TechMatte telefoonhouder ventilatierooster 2-pack", "B0C7GJ41G4", "reserve; possible Electronics 6% commission"),
    ("Car Accessories", "ATHLON TOOLS kofferbak organizer opvouwbaar", "B09ZHVSV9V", "reserve"),
    ("Car Accessories", "Ergocar kofferbak organizer 70L", "B08R8HLTVF", "reserve"),
    ("Car Accessories", "FORTEM kofferbak organizer 90L", "B07R81J2Y9", "reserve"),
]
for cat, title, asin, note in SEED:
    add_product(cat, title, asin, note)

# ------------------------------------------------------------- OBD2 diagnostics
DIAG_BRANDS = [
    "Launch", "Autel", "Foxwell", "Topdon", "ANCEL", "iCarsoft", "OBDLink",
    "Vgate", "Konnwei", "Thinkcar", "Xtool", "Mucar", "Kingbolen", "Humzor",
    "NEXAS", "Autophix", "Veepeak", "Carista", "OBDeleven", "BlueDriver",
]
DIAG_TYPES = [
    "OBD2 diagnoseapparaat", "OBD2 scanner bluetooth", "foutcodelezer auto",
    "diagnoseapparaat alle systemen", "OBD2 scanner live data",
    "auto diagnose tablet", "OBD2 adapter wifi", "ELM327 bluetooth adapter",
    "diagnoseapparaat ABS airbag", "OBD2 scanner Nederlands",
]
for brand in DIAG_BRANDS:
    for dtype in DIAG_TYPES:
        add_search("OBD2 Diagnostics", dtype, brand, f"{brand} {dtype}")

DIAG_TOPICS = [
    "OBD2 verlengkabel 16 pin", "OBD2 splitter kabel", "OBD2 naar USB kabel",
    "ELM327 USB diagnose kabel", "auto accutester digitaal",
    "accutester met printer", "multimeter auto elektrisch",
    "stroomtang multimeter auto", "testlamp auto 12V", "zekeringtester auto",
    "relais tester auto", "injector tester", "compressietester benzine",
    "compressietester diesel", "cilinder lektester", "rookmachine lekdetectie auto",
    "endoscoop camera auto inspectie", "stethoscoop auto monteur",
    "timing lamp ontsteking", "toerenteller tester auto",
    "brandstofdruk tester set", "remvloeistof tester", "koelvloeistof tester refractometer",
    "airco manometer set R134a", "airco lekdetectie UV lamp",
    "bandenspanning meter digitaal", "TPMS programmeer apparaat",
    "sleutel programmeer apparaat auto", "CAN bus tester",
    "oscilloscoop auto diagnose", "temperatuurmeter infrarood auto",
    "lambda sonde tester", "gasklephuis reiniger spray",
    "EGR reiniger spray diesel", "DPF reiniger additief",
    "injector reiniger benzine additief", "motor flush additief",
    "octaan booster additief", "diesel additief winter",
    "AdBlue additief kristallisatie",
]
for topic in DIAG_TOPICS:
    add_search("OBD2 Diagnostics", "Test- en meetapparatuur", topic.split()[0], topic)

# ---------------------------------------------------------------- mechanic tools
TOOL_BRANDS = [
    "KS Tools", "Gedore", "Hazet", "Facom", "BGS technic", "Proxxon",
    "Stanley", "Bosch Professional", "Makita", "DeWalt",
]
TOOL_TYPES = [
    "doppenset", "ratel set", "momentsleutel", "steeksleutelset",
    "ringsleutelset", "inbussleutelset", "torx sleutelset",
    "schroevendraaier set", "tangenset", "waterpomptang",
    "grip tang set", "kniptang", "combinatietang",
    "hamer set monteur", "beitel set", "ponsen set",
    "dopsleutel 1/2 inch set", "krachtdoppen set", "verlengstukken doppenset",
    "kruissleutel wielmoeren", "wielmoer doppen set", "oliefilter sleutel",
    "oliefilter tang", "bougiesleutel set", "gloeibougie sleutel",
    "remzuiger terugstel set", "remleiding fels set", "veerspanner set",
    "kogelgewricht pers set", "wiellager pers set", "trekker set lagers",
    "distributie timing gereedschap set", "waterpomp tang set",
    "slangklem tang set", "zekeringtang set", "krimptang kabelschoenen",
    "draadstripper tang", "soldeerbout set", "heteluchtpistool",
    "accu lader auto", "jumpstarter auto", "compressor 12V bandenpomp",
    "garagekrik hydraulisch", "assteunen set", "oprijbokken set",
    "werkplaatswagen gereedschap", "gereedschapswagen gevuld",
    "koffer gereedschapsset monteur", "magnetische schaal bouten",
    "LED werklamp accu", "inspectielamp LED monteur",
]
for brand in TOOL_BRANDS:
    for ttype in TOOL_TYPES:
        add_search("Mechanic Tools", ttype, brand, f"{brand} {ttype}")

TOOL_TOPICS = [
    "momentsleutel 1/2 inch 40-200 Nm", "momentsleutel 3/8 inch",
    "digitale momentsleutel adapter", "slagmoersleutel accu 1/2 inch",
    "slagmoersleutel pneumatisch", "ratel pneumatisch 1/2 inch",
    "boormachine accu set monteur", "haakse slijper accu",
    "reciprozaag accu", "pneumatische beitelhamer",
    "vetspuit handmatig", "olie afzuigpomp handmatig",
    "olie opvangbak 10 liter", "koelvloeistof vulset vacuüm",
    "rem ontluchtingsset vacuüm", "rem ontluchter drukvat",
    "koppeling centreer set", "vliegwiel blokkeer gereedschap",
    "nokkenas blokkeer gereedschap", "krukas poelie trekker",
    "dynamo vrijloop poelie sleutel", "airco vulslangen set",
    "banden reparatie set pluggen", "ventiel gereedschap banden",
    "wielbalans gewichten set", "uitlaat pijp snijder",
    "lambda sonde dop sleutel", "injector verwijder set diesel",
    "gloeibougie verwijder set", "turbo slang klemmen set",
    "kabelboom reparatie set stekkers", "krimpkous set auto elektrisch",
    "zekeringen set auto mini", "relais set auto 12V",
    "accuklemmen set", "startkabels 25mm2", "sleepkabel auto",
    "spanbanden set auto", "handschoenen monteur nitril",
    "veiligheidsbril werkplaats", "kniebeschermers monteur",
    "rolbed monteur ligbed", "motorkraan inklapbaar",
    "motorsteun standaard", "versnellingsbak krik",
    "werkbank garage", "opbergkasten garage gereedschap",
]
for topic in TOOL_TOPICS:
    add_search("Mechanic Tools", "Werkplaats gereedschap", topic.split()[0], topic)

# ------------------------------------------------------------------ spare parts
# No fitment claims: buyer verifies make/model/year/engine and OE number.
PART_BRANDS = [
    "Bosch", "Brembo", "febi bilstein", "ATE", "Mann-Filter", "Mahle",
    "Valeo", "SKF", "NGK", "Continental", "Sachs", "Monroe",
]
PART_TYPES = [
    "remblokken", "remschijven", "remklauw", "remslang",
    "oliefilter", "luchtfilter", "brandstoffilter", "interieurfilter",
    "ruitenwissers", "bougies", "gloeibougies", "bobine ontsteking",
    "dynamo", "startmotor", "accu auto", "waterpomp",
    "thermostaat", "radiateur", "koelventilator", "distributieriem set",
    "multiriem", "spanrol distributie", "schokdempers", "veren onderstel",
    "draagarm", "fuseekogel", "stuurkogel", "stabilisatorstang",
    "wiellager", "aandrijfas", "homokineet", "koppelingsset",
    "vliegwiel tweemassa", "uitlaatdemper", "katalysator",
    "lambda sonde", "luchtmassameter", "EGR klep", "gasklephuis",
    "brandstofpomp", "injector diesel", "turbo", "intercooler",
    "airco compressor", "airco condensor", "koplamp", "achterlicht",
    "richtingaanwijzer", "spiegel elektrisch", "deurklink",
    "raammechanisme", "slot cilinder auto", "sleutel behuizing auto",
]
for brand in PART_BRANDS:
    for ptype in PART_TYPES:
        add_search("Spare Parts", ptype, brand, f"{brand} {ptype}")

PART_TOPICS = [
    "motorolie 5W30 volsynthetisch", "motorolie 5W40", "motorolie 0W20",
    "motorolie 10W40", "versnellingsbak olie ATF", "differentieel olie 75W90",
    "remvloeistof DOT 4", "remvloeistof DOT 5.1", "koelvloeistof G12 roze",
    "koelvloeistof G13", "stuurbekrachtiging olie", "ruitensproeier vloeistof winter",
    "AdBlue 10 liter", "remmenreiniger spray", "kruipolie spray",
    "siliconenspray auto", "kettingspray motor", "kopervet remmen",
    "keramisch vet remmen", "afdichtingsmiddel motor siliconen",
    "schroefdraad borgmiddel Loctite", "pakking set motor",
    "koppakking set", "kleppendeksel pakking", "carterplug met ring",
    "olie aftapplug set", "slangklemmen set RVS", "brandstofslang meter",
    "vacuümslang siliconen", "turbo slang siliconen", "uitlaat montagepasta",
    "uitlaat klem set", "bandenventielen set TPMS", "wielbouten set",
    "wielmoeren set", "naafkapjes set", "ventieldopjes aluminium",
    "kentekenplaathouder", "trekhaak kabelset 13 polig",
    "parkeersensor set achter", "achteruitrijcamera set",
    "autoradio dubbel DIN", "autospeakers set", "subwoofer auto actief",
    "antenne haaievin auto", "dakdragers set", "dakkoffer 400 liter",
    "fietsendrager trekhaak", "sneeuwkettingen set", "winterbanden op velg",
    "zomerbanden set", "all season banden",
]
for topic in PART_TOPICS:
    add_search("Spare Parts", "Vloeistoffen en verbruik", topic.split()[0], topic)

# --------------------------------------------------------------- car accessories
ACC_BRANDS = [
    "Lamicall", "UGREEN", "Baseus", "Spigen", "Anker", "Ring",
    "Osram", "Philips", "Michelin", "Kärcher",
]
ACC_TYPES = [
    "telefoonhouder auto", "autolader USB C snel laden",
    "dashcam voor en achter", "dashcam 4K GPS", "kofferbak organizer",
    "autostoel organizer achterbank", "vloermatten auto rubber",
    "stoelhoezen set auto", "stuurhoes leer", "zonnescherm voorruit auto",
    "ijskrabber auto", "sneeuwborstel auto", "autostofzuiger draadloos",
    "bandenpomp digitaal 12V", "jumpstarter powerbank auto",
    "LED koplamp lampen H7", "LED binnenverlichting auto",
    "geurverfrisser auto", "prullenbak auto klein",
    "bekerhouder auto extra", "hoofdsteun kussen auto",
    "lendensteun kussen auto", "hondendeken achterbank auto",
    "kinderzitje beschermmat", "raamfolie zonwering auto",
    "deurbeschermer auto garage", "bumperbeschermer kofferbak",
    "kentekenplaathouder zonder reclame", "autoshampoo wax",
    "velgenreiniger spray", "interieurreiniger auto",
    "leerconditioner auto stoelen", "microvezel doeken auto set",
    "polijstmachine auto accu", "hogedrukreiniger auto foam",
    "noodhamer veiligheidsgordel snijder", "gevarendriehoek auto",
    "veiligheidsvest auto reflecterend", "EHBO set auto",
    "brandblusser auto 1kg",
]
for brand in ACC_BRANDS:
    for atype in ACC_TYPES:
        add_search("Car Accessories", atype, brand, f"{brand} {atype}")

ACC_TOPICS = [
    "draadloze CarPlay adapter", "Android Auto adapter draadloos",
    "Bluetooth FM transmitter auto", "AUX bluetooth ontvanger auto",
    "USB C kabel auto snelladen", "magneet telefoonhouder ventilatie",
    "telefoonhouder zuignap voorruit", "tablet houder achterbank auto",
    "koelbox auto 12V", "waterkoker auto 12V", "verwarmd zitkussen auto",
    "massagekussen auto 12V", "luchtverfrisser diffuser auto",
    "ozon generator auto geur", "vochtvreter auto herbruikbaar",
    "antislip mat dashboard", "opbergnet kofferbak", "spanband kofferbak",
    "bagagenet dak auto", "dakbagage tas waterdicht",
    "fietsendrager achterklep", "ski drager dak", "surfboard dakdragers banden",
    "tent achterklep auto kamperen", "luchtbed auto achterbank",
    "raamhorren auto kamperen", "omvormer 12V naar 230V auto",
    "zonnepaneel auto accu druppellader", "accu druppellader onderhoud",
    "motorverwarming standkachel diesel", "standkachel afstandsbediening",
    "alarm auto GPS tracker", "GPS tracker auto SIM",
    "stuurslot anti diefstal", "wielklem aanhanger",
    "achteruitkijkspiegel breedbeeld", "dode hoek spiegel set",
    "parkeerhulp garage muurbescherming", "vloertegels garage klik",
    "opbergrekken garage zwaar",
]
for topic in ACC_TOPICS:
    add_search("Car Accessories", "Comfort en veiligheid", topic.split()[0], topic)

# --------------------------------------------------------------------- output
counts = Counter(e["category"] for e in entries)
type_counts = Counter(e["type"] for e in entries)
assert len(entries) >= 1000, f"only {len(entries)} entries"
assert all(TAG in e["affiliate_url"] for e in entries)
queries = [e["query_nl"] for e in entries if e["query_nl"]]
assert len(queries) == len(set(q.lower() for q in queries)), "duplicate queries"

doc = {
    "name": "MecanoCars Amazon.nl affiliate catalogue dataset",
    "generated": GENERATED,
    "tracking_id": TAG,
    "disclosure": "As an Amazon Associate I earn from qualifying purchases.",
    "honesty_note": (
        "Search entries are real Dutch Amazon.nl search queries with the affiliate tag; "
        "they are NOT verified individual products. Product entries are real ASINs from "
        "search-indexed Amazon.nl pages with price/availability not verified. "
        "Amazon.nl bot-blocks our browser, so no live price/rating/stock/image is claimed. "
        "Buyer verifies fitment (make/model/year/engine/OE) before buying spare parts."
    ),
    "total_entries": len(entries),
    "counts_by_category": dict(counts),
    "counts_by_type": dict(type_counts),
    "entries": entries,
}

with open(os.path.join(HERE, "products.json"), "w", encoding="utf-8") as fh:
    json.dump(doc, fh, ensure_ascii=False, indent=1)
    fh.write("\n")

with open(os.path.join(HERE, "products.csv"), "w", encoding="utf-8", newline="") as fh:
    writer = csv.writer(fh)
    writer.writerow(["id", "type", "category", "subcategory", "brand_or_topic",
                     "title", "query_nl", "asin", "affiliate_url",
                     "price_status", "availability", "verified"])
    for e in entries:
        writer.writerow([e["id"], e["type"], e["category"], e["subcategory"],
                         e["brand_or_topic"], e["title"], e["query_nl"] or "",
                         e["asin"] or "", e["affiliate_url"], e["price_status"],
                         e["availability"], str(e["verified"]).lower()])

print(f"total={len(entries)} by_category={dict(counts)} by_type={dict(type_counts)}")
