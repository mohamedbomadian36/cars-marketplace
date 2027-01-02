#!/usr/bin/env python3
"""Render SEO catalogue pages from catalogue/products.json.
No prices/ratings/stock/images: Amazon rules reserve those for Creators API.
Cards use original MecanoCars SVG illustrations (labelled, not product photos)
and tagged Amazon.nl links only. Real Amazon photos require Creators API."""
import json, html, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = "https://cars-marketplace.pages.dev"
data = json.loads((ROOT/"catalogue/products.json").read_text())
entries = data["entries"]
CATS = [
 ("OBD2 Diagnostics","catalogue-obd2.html","OBD2 scanner & diagnoseapparaat kopen | MecanoCars",
  "OBD2 scanner, foutcodelezer en auto diagnoseapparaat van Launch, Autel en meer. Vergelijk OBD2 diagnostics op Amazon.nl via MecanoCars.",
  "🔌","OBD2 scanner · foutcodelezer · diagnoseapparaat"),
 ("Mechanic Tools","catalogue-tools.html","Autogereedschap & mechanic tools | MecanoCars",
  "Autogereedschap voor monteurs: doppensets, momentsleutels, krikken en werkplaats gereedschap. Mechanic tools op Amazon.nl via MecanoCars.",
  "🧰","doppenset · momentsleutel · autogereedschap"),
 ("Spare Parts","catalogue-spare-parts.html","Auto onderdelen: remblokken, filters & meer | MecanoCars",
  "Auto onderdelen kopen: remblokken, remschijven, oliefilter, luchtfilter, ruitenwissers en accu. Spare parts op Amazon.nl via MecanoCars — controleer altijd de pasvorm.",
  "⚙️","remblokken · oliefilter · auto onderdelen"),
 ("Car Accessories","catalogue-accessories.html","Auto accessoires | MecanoCars",
  "Auto accessoires: telefoonhouders, dashcams, kofferbak organizers en autoladers. Car accessories op Amazon.nl via MecanoCars.",
  "🚗","telefoonhouder · dashcam · auto accessoires"),
]

# Original MecanoCars line illustrations (drawn for this repo, no copied product photos).
# Each symbol is a generic product-type drawing, labelled on every card as an illustration.
ILLUSTRATIONS = {
 "obd": '<rect x="34" y="18" width="52" height="78" rx="10"/><rect x="44" y="30" width="32" height="26" rx="3"/><path d="M48 70h24M48 80h16"/><path d="M60 96v10l-14 8"/>',
 "brake": '<circle cx="60" cy="60" r="38"/><circle cx="60" cy="60" r="13"/><circle cx="60" cy="36" r="4"/><circle cx="81" cy="72" r="4"/><circle cx="39" cy="72" r="4"/><path d="M84 30a42 42 0 0 1 12 30l-16 4a30 30 0 0 0-8-22z"/>',
 "filter": '<rect x="38" y="28" width="44" height="64" rx="8"/><path d="M48 28v64M60 28v64M72 28v64M38 44h44M38 76h44"/>',
 "wiper": '<path d="M24 92L82 30"/><path d="M70 24l24 10-8 12-24-10z"/><path d="M30 98h64"/>',
 "spark": '<path d="M52 16h16v22H52zM56 38h8v28h-8zM60 66v18l18 8"/><path d="M46 28h28M46 38h28"/>',
 "battery": '<rect x="24" y="38" width="72" height="50" rx="6"/><path d="M38 38V28h16v10M66 38V28h16v10M40 58h14M47 51v14M68 58h14"/>',
 "engine": '<path d="M34 44h18l8-14h22v14h12v38H34z"/><path d="M46 82v12h36V82M52 58h24"/>',
 "suspension": '<path d="M60 14v14M44 28h32l-32 14h32l-32 14h32l-32 14h32M60 84v22M42 106h36"/>',
 "exhaust": '<path d="M18 42h42a18 18 0 0 1 18 18v8"/><rect x="70" y="62" width="34" height="26" rx="12"/><path d="M78 75h18"/>',
 "light": '<path d="M28 38h34l30 14-30 16H28z"/><path d="M42 46v14M58 48v10M96 42l8-6M100 56h10M96 70l8 6"/>',
 "socket": '<path d="M38 24h44v34l-12 12H50L38 58z"/><circle cx="60" cy="44" r="11"/><path d="M52 82h16v24H52z"/>',
 "wrench": '<path d="M78 20a20 20 0 1 0 20 20L62 76a10 10 0 0 1-14-14l28-28"/><circle cx="34" cy="86" r="7"/>',
 "jack": '<path d="M22 92h76M34 92l26-38 26 38M60 54V34M48 34h24"/><circle cx="34" cy="100" r="6"/><circle cx="88" cy="100" r="6"/>',
 "charger": '<rect x="40" y="22" width="40" height="66" rx="9"/><path d="M62 34L50 58h12l-8 20 22-30H63z"/><path d="M52 88v14M68 88v14"/>',
 "phone": '<rect x="42" y="16" width="36" height="72" rx="8"/><path d="M54 78h12M60 88v14M40 102h40"/>',
 "dashcam": '<rect x="26" y="38" width="68" height="42" rx="9"/><circle cx="60" cy="59" r="14"/><circle cx="60" cy="59" r="6"/><path d="M60 38V24M44 24h32"/>',
 "organizer": '<path d="M24 48h72l-8 48H32z"/><path d="M24 48l10-18h52l10 18M44 64h32M44 78h32"/>',
 "cleaning": '<path d="M52 34h22l6 12v52H44V46z"/><path d="M56 34V22h14v12M52 62h20M52 76h20"/><path d="M84 30l10-8M88 44h14"/>',
 "gear": '<circle cx="60" cy="60" r="20"/><path d="M60 20v16M60 84v16M20 60h16M84 60h16M32 32l11 11M77 77l11 11M88 32L77 43M43 77L32 88"/>',
 "car": '<path d="M22 76l10-28h48l18 28M18 76h84v18H18z"/><circle cx="38" cy="94" r="9"/><circle cx="82" cy="94" r="9"/>',
}
def illustration_key(e):
    t=(e["category"]+" "+e["subcategory"]+" "+e["title"]).lower()
    rules=[("obd",["obd","diagnose","foutcode","elm327","scanner"]),("brake",["remblok","remschijf","remklauw","remslang","brake"]),
    ("filter",["filter"]),("wiper",["ruitenwisser"]),("spark",["bougie","bobine"]),("battery",["accu auto","jumpstarter","accu lader"]),
    ("suspension",["schokdemper","veren","draagarm","fuseekogel","stuurkogel","stabilisator","wiellager","veerspanner"]),
    ("exhaust",["uitlaat","katalysator","lambda"]),("light",["koplamp","achterlicht","richtingaanwijzer","led","werklamp","inspectielamp"]),
    ("jack",["krik","assteun","oprijbok"]),("socket",["doppen","dopsleutel","ratel","krachtdoppen","wielmoer","kruissleutel"]),
    ("charger",["autolader","compressor","bandenpomp","soldeerbout","hetelucht"]),("phone",["telefoonhouder"]),
    ("dashcam",["dashcam"]),("organizer",["organizer","kofferbak","autostoel","vloermatten","stoelhoezen"]),
    ("cleaning",["shampoo","reiniger","microvezel","polijst","hogedruk","leerconditioner"]),
    ("engine",["dynamo","startmotor","waterpomp","thermostaat","radiateur","distributie","koppeling","turbo","injector","brandstofpomp","gasklep","egr","airco","aandrijfas","homokineet"]),
    ("wrench",["sleutel","tang","hamer","beitel","gereedschap","werkplaats","koffer"])]
    for key, words in rules:
        if any(w in t for w in words): return key
    return "gear" if e["category"]=="Spare Parts" else "car"
SPRITE = '<svg class="illsprite" aria-hidden="true" focusable="false"><defs>' + "".join(
 f'<symbol id="ill-{k}" viewBox="0 0 120 120">{v}</symbol>' for k,v in ILLUSTRATIONS.items()) + '</defs></svg>'

def esc(s): return html.escape(str(s or ""), quote=True)
def initials(e):
    w=[x for x in str(e.get("brand_or_topic") or e["title"]).split() if x]
    return esc("".join(x[0] for x in w[:2]).upper() or "M")
def card(e, icon):
    if e.get("image_url") and e.get("image_source") and e.get("image_licence"):
        img=(f'<div class="pimg pimg-photo"><img class="pphoto" src="{esc(e["image_url"])}" alt="{esc(e.get("image_alt") or e["title"])}" loading="lazy">'
             f'<small>{"Type photo — not exact model" if e.get("image_kind")=="type" else "Related type photo — not exact product/model" if e.get("image_kind")=="related" else "Genuine photo"} · <a href="{esc(e["image_source"])}" target="_blank" rel="noopener noreferrer">{esc(e.get("image_attribution") or e["image_licence"])}</a></small></div>')
    elif e.get("image_kind")=="placeholder":
        img=(f'<div class="pimg pimg-placeholder" role="img" aria-label="{esc(e.get("image_alt") or e["title"])}"><span class="pplaceholder-brand">{esc(e.get("brand_or_topic") or "MecanoCars")}</span><strong class="pplaceholder-model">{esc(e.get("model") or e["title"])}</strong><small>Photo placeholder — no licensed exact-model photo yet · See real photo on Amazon</small></div>')
    else:
        img=(f'<div class="pimg"><svg class="pill" role="img" aria-label="Illustration of {esc(e["subcategory"])}, not the actual product"><use href="#ill-{illustration_key(e)}"></use></svg><span class="pinitials">{initials(e)}</span><small>Illustration — not the actual product · Photo on Amazon</small></div>')
    badge="ASIN product \u00b7 price/stock not verified" if e.get("asin") else "Search entry \u00b7 not a verified individual product"
    return (f'<article class="pcard" data-search="{esc((e["title"]+" "+e["subcategory"]+" "+str(e.get("brand_or_topic") or "")+" "+str(e.get("autel_series") or "")).lower())}" data-sub="{esc(e["subcategory"])}" data-brand="{esc(e.get("brand_or_topic") or "")}" data-kind="{esc(e["type"])}" data-series="{esc(e.get("autel_series") or "")}">'
      + img +
      f'<div class="pbody"><span class="pkicker">{esc(e["subcategory"])}</span><span class="pbadge">{esc(badge)}</span><h3>{esc(e["title"])}</h3>'
      + ('<p class="pfit">Fitment: unverified \u2014 confirm make/model/year/engine/OE</p>' if e["category"]=="Spare Parts" else "")
      + f'<p class="pprice">Price on Amazon.nl</p>'
      f'<a class="pbtn" href="{esc(e["affiliate_url"])}" target="_blank" rel="sponsored noopener noreferrer">View on Amazon ↗</a></div></article>')
def head(title, desc, path):
    return f'''<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{BASE}/{path}">
<link rel="alternate" hreflang="nl" href="{BASE}/{path}?lang=nl">
<link rel="alternate" hreflang="en" href="{BASE}/{path}?lang=en">
<link rel="alternate" hreflang="fr" href="{BASE}/{path}?lang=fr">
<link rel="alternate" hreflang="de" href="{BASE}/{path}?lang=de">
<link rel="alternate" hreflang="es" href="{BASE}/{path}?lang=es">
<link rel="alternate" hreflang="ca" href="{BASE}/{path}?lang=ca">
<link rel="alternate" hreflang="x-default" href="{BASE}/{path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="MecanoCars">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{BASE}/{path}">
<meta name="twitter:card" content="summary">
<link rel="stylesheet" href="marketplace.css"><link rel="stylesheet" href="catalogue-page.css"></head><body><a class="skip-link" href="#main">Skip to main content</a>
<div class="topbar"><div class="shell topinner"><a class="brand" href="index.html"><span class="brandmark">M</span>MecanoCars</a><nav class="navlinks" aria-label="Primary"><a href="listings.html">Find a car</a><a href="catalogue.html">Catalogue</a><a href="vehicle-report.html">Vehicle report</a><a href="services.html">Vehicle services</a><a href="sell.html">Sell your car</a><a href="account.html">My account</a><a class="navcta" href="listings.html">Explore cars ↗</a></nav></div></div>
<main id="main" tabindex="-1" class="shell">{SPRITE}'''
FOOT = '''</main><footer class="footer"><div class="shell footerinner"><div><a class="brand" href="index.html" style="color:white"><span class="brandmark">M</span>MecanoCars</a><small> A free European car marketplace at launch.</small></div><small>Real seller listings only · No listing fees · No sale commission</small></div></footer>
<script src="catalogue.js"></script><script src="i18n.js" defer></script></body></html>'''
DISC = ('<p class="disclosure"><strong>Affiliate disclosure:</strong> As an Amazon Associate I earn from qualifying purchases. '
 'Prices, ratings and availability are shown by the shop at click time and can change. '
 'AliExpress and AUTODOC links are plain shop links for now (affiliate approval pending) — MecanoCars earns nothing from them yet. '
 'Cards marked Photo placeholder show the model name only, because no licensed exact-model photo was verified — see the real photo on Amazon. Cards marked Genuine photo show a licensed photo of that exact model/type; cards marked Type photo show a licensed Wikimedia Commons photo of that product type/subcategory, and cards marked Related type photo show a licensed photo of a closely related product type — neither is the exact brand/model/product. '
 'For spare parts, always check fitment for your exact make, model, year, engine and OE number before buying.</p>')
SHOPS = '''<section class="shops"><h2 class="rowtitle">More shops / Meer winkels</h2>
<p class="parts-muted">Compare the same part across shops. Amazon links are affiliate links (tag mecanocarseu-21). AliExpress and AUTODOC links are plain links while affiliate approval is pending. No prices or photos are copied here — each shop shows its own live price and stock. Always check the OE number and exact fitment.</p>
<div class="catgrid">
<a class="catcard" href="https://www.amazon.nl/s?k=auto+onderdelen&amp;tag=mecanocarseu-21" target="_blank" rel="sponsored noopener noreferrer"><span class="picon">🛒</span><h3>Amazon.nl</h3><p>Car parts, OBD2, tools · affiliate link</p><span class="textlink">Search Amazon →</span></a>
<a class="catcard" href="https://www.aliexpress.com/wholesale?SearchText=car+parts+OBD2+scanner" target="_blank" rel="noopener noreferrer"><span class="picon">🌏</span><h3>AliExpress</h3><p>OBD2, accessories, tools · plain link, approval pending</p><span class="textlink">Search AliExpress →</span></a>
<a class="catcard" href="https://www.autodoc.nl/" target="_blank" rel="noopener noreferrer"><span class="picon">🔧</span><h3>AUTODOC NL</h3><p>Spare parts by vehicle · plain link, Awin approval pending</p><span class="textlink">Open AUTODOC.nl →</span></a>
<a class="catcard" href="https://www.autodoc.es/" target="_blank" rel="noopener noreferrer"><span class="picon">🔧</span><h3>AUTODOC ES</h3><p>Recambios por vehículo · plain link, Awin approval pending</p><span class="textlink">Open AUTODOC.es →</span></a>
</div>
<p class="parts-muted">Quick searches:
<a href="https://www.aliexpress.com/wholesale?SearchText=OBD2+scanner" target="_blank" rel="noopener noreferrer">AliExpress OBD2</a> ·
<a href="https://www.aliexpress.com/wholesale?SearchText=car+mechanic+tools" target="_blank" rel="noopener noreferrer">AliExpress tools</a> ·
<a href="https://www.aliexpress.com/wholesale?SearchText=car+accessories" target="_blank" rel="noopener noreferrer">AliExpress accessories</a> ·
<a href="https://www.amazon.nl/s?k=remblokken&amp;tag=mecanocarseu-21" target="_blank" rel="sponsored noopener noreferrer">Amazon remblokken</a></p></section>'''
counts = collections.Counter(e["category"] for e in entries)
def photo_rank(e):
    return 0 if e.get("image_url") and e.get("image_kind") not in ("type","related") else 1 if e.get("image_kind")=="type" else 2 if e.get("image_kind")=="related" else 3
def photo_first(items): return sorted(items, key=photo_rank)
# Category pages (all entries, static for SEO; JS filters)
for cat, path, title, desc, icon, kw in CATS:
    items=photo_first([e for e in entries if e["category"]==cat])
    subs=sorted(set(e["subcategory"] for e in items))
    opts="".join(f'<option value="{esc(s)}">{esc(s)}</option>' for s in subs)
    brands=sorted(set(str(e.get("brand_or_topic") or "") for e in items if e.get("brand_or_topic")))
    bopts="".join(f'<option value="{esc(b)}">{esc(b)}</option>' for b in brands)
    series=sorted(set(e.get("autel_series") for e in items if e.get("autel_series")))
    sopts="".join(f'<option value="{esc(b)}">{esc(b)}</option>' for b in series)
    featured="".join(card(e,icon) for e in items[:12])
    grid="".join(card(e,icon) for e in items)
    autel=""
    if cat=="OBD2 Diagnostics":
        aut=[e for e in items if e.get("brand_or_topic")=="Autel"]
        autel=f'<h2 class="rowtitle">Autel — {len(aut)} modellen / models</h2><p class="parts-muted">Alle Autel modellen met Amazon.nl affiliate links (tag mecanocarseu-21). Placeholder betekent: nog geen gelicentieerde foto van dit exacte model — bekijk de echte productfoto op Amazon. <a href="catalogue-obd2.html?q=autel">Filter: alleen Autel tonen</a> · Series: <a href="catalogue-obd2.html?q=maxisys">MaxiSys</a> · <a href="catalogue-obd2.html?q=maxicom">MaxiCOM</a> · <a href="catalogue-obd2.html?q=maxicheck">MaxiCheck</a> · <a href="catalogue-obd2.html?q=maxiim">MaxiIM</a> · <a href="catalogue-obd2.html?q=maxitpms">MaxiTPMS</a> · <a href="catalogue-obd2.html?q=maxibas">MaxiBAS</a> · <a href="catalogue-obd2.html?q=maxivideo">MaxiVideo</a> · <a href="autel-vs-launch.html">Autel vs Launch comparison</a></p><p class="parts-muted"> · <a href="https://www.amazon.nl/s?k=Autel+diagnoseapparaat&amp;tag=mecanocarseu-21" target="_blank" rel="sponsored noopener noreferrer">Alle Autel op Amazon.nl ↗</a></p><div class="carousel" aria-label="Autel">'+"".join(card(e,icon) for e in aut)+'</div>'
    page=head(title,desc,path)+f'''
<section class="cathead"><span class="kicker">{esc(kw)}</span><h1>{esc(cat)} — {len(items)} keuzes</h1>
<p>{esc(desc)}</p>{DISC}
<p><a class="textlink" href="catalogue.html">← Alle categorieën / All categories</a></p></section>
{autel}<h2 class="rowtitle">Uitgelicht / Featured</h2><div class="carousel" aria-label="Featured {esc(cat)}">{featured}</div>
<div class="catfilter"><label>Zoek / Search <input id="catSearch" type="search" placeholder="bijv. remblokken, Launch, Bosch…" autocomplete="off"></label>
<label>Categorie <select id="catSub"><option value="">Alle / All</option>{opts}</select></label>
<label>Type <select id="catKind"><option value="">Alle resultaten</option><option value="product">ASIN product</option><option value="search">Search entry</option></select></label>
<label>Merk / Brand <select id="catBrand"><option value="">Alle / All</option>{bopts}</select></label>
<label>Serie / Series <select id="catSeries"><option value="">Alle / All</option>{sopts}</select></label>
<label>Sorteren <select id="catSort"><option value="">Standaard</option><option value="az">Naam A–Z</option><option value="za">Naam Z–A</option></select></label>
<p id="catCount" aria-live="polite">{len(items)} resultaten</p><button class="catclear" id="catClear" type="button" hidden>Wis filters</button></div>
<div class="pgrid" id="catGrid">{grid}</div>
<p class="empty" id="catEmpty" hidden>Geen resultaten — probeer een andere zoekterm.</p>
'''+FOOT
    (ROOT/path).write_text(page)
    print(path, len(items), len(page))
# Index page
catcards="".join(
 f'<a class="catcard" href="{path}"><span class="picon">{icon}</span><h3>{esc(cat)}</h3><p>{counts[cat]} keuzes · {esc(kw)}</p><span class="textlink">Bekijk categorie →</span></a>'
 for cat,path,_,_,icon,kw in CATS)
makes=["Abarth","Alfa Romeo","Audi","BMW","Citroën","Dacia","Fiat","Ford","Honda","Hyundai","Iveco","Jaguar","Jeep","Kia","Land Rover","Lexus","MAN","Mazda","Mercedes-Benz","MINI","Mitsubishi","Nissan","Opel","Peugeot","Porsche","Renault","SEAT","Škoda","Smart","Subaru","Suzuki","Tesla","Toyota","Volkswagen","Volvo"]
make_options="".join(f'<option>{esc(make)}</option>' for make in makes)
year_options="".join(f'<option value="{year}">{year}</option>' for year in range(2027,1991,-1))
parts=[("Brake discs","◉"),("Brake pads","◈"),("Brake caliper","⚙"),("Drum brake","◎"),("ABS sensor","⌁"),("Brake caliper repair kit","⚒"),("Oil filter","◉"),("Air filter","▤"),("Timing belt kit","⟳"),("Clutch kit","⚙"),("Shock absorber","↕"),("Alternator","⚡")]
part_categories="".join(f'<button type="button" data-part="{esc(name)}">{icon} <span>{esc(name)}</span></button>' for name,icon in parts)
rows=""
for cat,path,title,desc,icon,kw in CATS:
    items=photo_first([e for e in entries if e["category"]==cat])[:10]
    rows+=f'<h2 class="rowtitle"><a href="{path}">{esc(cat)}</a> <small>({counts[cat]})</small></h2><div class="carousel">'+"".join(card(e,icon) for e in items)+'</div>'
index=head("Auto onderdelen, OBD2 & gereedschap catalogue | MecanoCars",
 f"MecanoCars catalogue: {len(entries)} keuzes in auto onderdelen, OBD2 scanners, autogereedschap en auto accessoires op Amazon.nl. Plus gratis auto verkopen in Europa.",
 "catalogue.html")+f'''
<section class="cathead"><span class="kicker">MecanoCars catalogue</span><h1>Auto onderdelen, OBD2 &amp; gereedschap</h1>
<p>{len(entries)} keuzes om te vergelijken op Amazon.nl — remblokken, oliefilters, OBD2 scanners, doppensets en meer. Car parts, diagnostics, tools and accessories.</p>{DISC}</section>
<section class="vehicle-parts" aria-labelledby="vehiclePartsTitle">
  <div class="parts-alert"><strong>Important:</strong> Select your exact vehicle before searching. Search results do not guarantee compatibility. Always confirm the OE number.</div>
  <div class="vehicle-parts-layout">
    <div class="vehicle-picker"><h2 id="vehiclePartsTitle">Find car parts for your vehicle</h2><p class="parts-muted">Choose your vehicle details to build a more precise parts search.</p>
      <form id="fitmentForm"><div class="reg-search"><label for="vehicleReg">Search by Dutch registration (RDW)</label><div class="reg-row"><span class="reg-country">NL</span><input id="vehicleReg" name="reg" placeholder="e.g. AB-123-C" autocomplete="off" maxlength="12"><button type="button" id="rdwLookup" class="rdw-btn">Look up RDW</button></div><p class="parts-muted" id="rdwStatus" aria-live="polite">Free RDW open data (opendata.rdw.nl). Fills make, model and year — it does not confirm part fitment.</p><div id="rdwResult" class="rdw-result" hidden></div></div>
      <p class="parts-step">1 <span>Select make</span></p><select id="vehicleMake" name="make" required><option value="">Select make</option>{make_options}</select>
      <p class="parts-step">2 <span>Select model</span></p><input id="vehicleModel" name="model" placeholder="Enter exact model (e.g. Sprinter)" list="vehicleModels" autocomplete="off" required><datalist id="vehicleModels"></datalist><p class="parts-muted" id="vehicleModelStatus" aria-live="polite">Choose make and year to load available models.</p>
      <p class="parts-step">3 <span>Select engine</span></p><input id="vehicleEngine" name="engine" placeholder="Engine code — type manually (e.g. OM651, 2.2 CDI)" autocomplete="off">
      <p class="parts-step">4 <span>Year</span></p><select id="vehicleYear" name="year" required><option value="">Select year</option>{year_options}</select>
      <label class="part-number-label" for="vehiclePart">Part name or OE number</label><input id="vehiclePart" name="part" placeholder="e.g. brake pads / OE number" required>
      <label class="part-number-label" for="shopSelect">Shop</label><select id="shopSelect" name="shop"><option value="amazon">Amazon.nl (affiliate)</option><option value="aliexpress">AliExpress (plain link)</option><option value="autodoc">AUTODOC NL (plain link)</option></select><button class="fitment-submit" type="submit">Search parts</button></form>
      <p class="fitment-warning">Vehicle selection helps narrow the search only. It does not confirm fitment. Verify the OE number with the seller or manufacturer before ordering.</p><p id="fitmentStatus" class="fitment-status" role="status" aria-live="polite"></p>
    </div>
    <div class="vehicle-parts-promo" aria-hidden="true"><div class="brake-art"><span>◉</span><i></i><b></b></div><h3>Find the right part for your car</h3><p>Search by vehicle details, part name or original equipment number.</p></div>
  </div>
  <h2 class="parts-category-title">Choose a car parts category</h2><div class="parts-categories">{part_categories}</div>
</section>
<div class="catgrid">{catcards}</div>{SHOPS}
{rows}
<section class="sellband"><div><h2>Auto verkopen? Gratis adverteren</h2><p>Publish your car for free across Europe — no listing fee, no sale commission at launch.</p></div><a class="btn" href="sell.html">Create a free listing →</a></section>
'''+FOOT
(ROOT/"catalogue.html").write_text(index); print("catalogue.html", len(index))

# Autel vs Launch comparison — no unsourced feature claims
comp=head("Autel vs Launch diagnostic tools comparison | MecanoCars","Compare Autel and Launch diagnostic series by category. Features are only shown when sourced; otherwise check manufacturer specifications.","autel-vs-launch.html")+"""
<section class="cathead"><span class="kicker">Diagnostic comparison</span><h1>Autel vs Launch</h1>
<p>Feature claims (ECU coding, active tests, IMMO, TPMS, DPF, ABS, airbag) vary by exact model, region and software version. MecanoCars does not claim a feature without a manufacturer source, so unverified cells say <strong>Check manufacturer spec</strong>.</p>
<div class="tablewrap"><table class="comptable"><thead><tr><th>Series</th><th>Models in catalogue</th><th>ECU coding</th><th>Active tests</th><th>IMMO</th><th>TPMS</th><th>DPF / ABS / Airbag</th><th>Source</th></tr></thead><tbody>
""" + "".join(f"<tr><td>{esc(sname)}</td><td>{sum(1 for e in entries if e.get('autel_series')==sname)}</td>"+"<td>Check manufacturer spec</td>"*5+'<td><a href="https://www.autel.com/" target="_blank" rel="noopener noreferrer">Autel official</a></td></tr>' for sname in ['MaxiSys','MaxiCOM','MaxiCheck','MaxiIM','MaxiTPMS','MaxiBAS','MaxiVideo']) + """
<tr><td>Launch CRP / X431 (search entries)</td><td>See OBD2 catalogue</td><td>Check manufacturer spec</td><td>Check manufacturer spec</td><td>Check manufacturer spec</td><td>Check manufacturer spec</td><td>Check manufacturer spec</td><td><a href="https://www.launchtech.co.uk/" target="_blank" rel="noopener noreferrer">Launch official</a></td></tr>
</tbody></table></div><p><a href="catalogue-obd2.html?q=autel">Browse Autel search entries</a> · <a href="catalogue-obd2.html?q=launch">Browse Launch</a></p></section>"""+FOOT
(ROOT/"autel-vs-launch.html").write_text(comp)
admin=head("Catalogue audit admin | MecanoCars","Internal catalogue quality detector.","admin-catalogue-audit.html")+"""
<section class="cathead"><h1>Catalogue audit</h1><p>Detects duplicate titles/URLs, missing affiliate tag, reused OBD2 photos, placeholders and unverified search entries from catalogue/products.json.</p><pre id="auditOut">Loading…</pre></section>
<script>fetch('catalogue/products.json').then(r=>r.json()).then(d=>{const e=d.entries;const dup=k=>e.length-new Set(e.map(x=>x[k])).size;const obd=e.filter(x=>x.category==='OBD2 Diagnostics');const imgs={};obd.forEach(x=>{if(x.image_url)imgs[x.image_url]=(imgs[x.image_url]||0)+1});document.getElementById('auditOut').textContent=JSON.stringify({total:e.length,duplicate_titles:dup('title'),duplicate_urls:dup('affiliate_url'),missing_tag:e.filter(x=>!x.affiliate_url.includes('tag=mecanocarseu-21')).length,asin_products:e.filter(x=>x.asin).length,search_entries:e.filter(x=>!x.asin).length,obd2_placeholders:obd.filter(x=>x.image_kind==='placeholder').length,obd2_reused_photo_urls:Object.values(imgs).filter(n=>n>1).length,fake_price_stock_rating:e.filter(x=>x.price||x.stock||x.rating).length},null,2)});</script>"""+FOOT
(ROOT/"admin-catalogue-audit.html").write_text(admin)

# sitemap + robots
urls=["","listings.html","catalogue.html"]+[c[1] for c in CATS]+["vehicle-report.html","services.html","account.html","sell.html","marketplace.html","marketplace-products.html","assisted-listing.html","autel-vs-launch.html","admin-catalogue-audit.html"]
sm='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
for u in urls: sm+=f"<url><loc>{BASE}/{u}</loc><changefreq>weekly</changefreq></url>\n"
sm+="</urlset>\n"; (ROOT/"sitemap.xml").write_text(sm)
(ROOT/"robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n")
print("sitemap", len(urls))
