#!/usr/bin/env python3
"""Render SEO catalogue pages from catalogue/products.json.
No prices/ratings/stock/images: Amazon rules reserve those for Creators API.
Cards use branded placeholder panels and tagged Amazon.nl links only."""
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
def esc(s): return html.escape(str(s or ""), quote=True)
def initials(e):
    w=[x for x in str(e.get("brand_or_topic") or e["title"]).split() if x]
    return esc("".join(x[0] for x in w[:2]).upper() or "M")
def card(e, icon):
    return (f'<article class="pcard" data-search="{esc((e["title"]+" "+e["subcategory"]+" "+str(e.get("brand_or_topic") or "")).lower())}" data-sub="{esc(e["subcategory"])}">'
      f'<div class="pimg" aria-hidden="true"><span class="picon">{icon}</span><span class="pinitials">{initials(e)}</span><small>Photo on Amazon</small></div>'
      f'<div class="pbody"><span class="pkicker">{esc(e["subcategory"])}</span><h3>{esc(e["title"])}</h3>'
      f'<p class="pprice">Price on Amazon.nl</p>'
      f'<a class="pbtn" href="{esc(e["affiliate_url"])}" target="_blank" rel="sponsored noopener noreferrer">View on Amazon ↗</a></div></article>')
def head(title, desc, path):
    return f'''<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{BASE}/{path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="MecanoCars">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{BASE}/{path}">
<meta name="twitter:card" content="summary">
<link rel="stylesheet" href="marketplace.css"><link rel="stylesheet" href="catalogue-page.css"></head><body>
<div class="topbar"><div class="shell topinner"><a class="brand" href="index.html"><span class="brandmark">M</span>MecanoCars</a><nav class="navlinks"><a href="listings.html">Find a car</a><a href="catalogue.html">Catalogue</a><a href="vehicle-report.html">Vehicle report</a><a href="services.html">Vehicle services</a><a href="index.html#sell">Sell your car</a><a href="account.html">My account</a><a class="navcta" href="listings.html">Explore cars ↗</a></nav></div></div>
<main class="shell">'''
FOOT = '''</main><footer class="footer"><div class="shell footerinner"><div><a class="brand" href="index.html" style="color:white"><span class="brandmark">M</span>MecanoCars</a><small> A free European car marketplace at launch.</small></div><small>Real seller listings only · No listing fees · No sale commission</small></div></footer>
<script src="catalogue.js"></script></body></html>'''
DISC = ('<p class="disclosure"><strong>Affiliate disclosure:</strong> As an Amazon Associate I earn from qualifying purchases. '
 'Prices, ratings and availability are shown by Amazon.nl at click time and can change. '
 'For spare parts, always check fitment for your exact make, model, year, engine and OE number before buying.</p>')
counts = collections.Counter(e["category"] for e in entries)
# Category pages (all entries, static for SEO; JS filters)
for cat, path, title, desc, icon, kw in CATS:
    items=[e for e in entries if e["category"]==cat]
    subs=sorted(set(e["subcategory"] for e in items))
    opts="".join(f'<option value="{esc(s)}">{esc(s)}</option>' for s in subs)
    featured="".join(card(e,icon) for e in items[:12])
    grid="".join(card(e,icon) for e in items)
    page=head(title,desc,path)+f'''
<section class="cathead"><span class="kicker">{esc(kw)}</span><h1>{esc(cat)} — {len(items)} keuzes</h1>
<p>{esc(desc)}</p>{DISC}
<p><a class="textlink" href="catalogue.html">← Alle categorieën / All categories</a></p></section>
<h2 class="rowtitle">Uitgelicht / Featured</h2><div class="carousel" aria-label="Featured {esc(cat)}">{featured}</div>
<div class="catfilter"><label>Zoek / Search <input id="catSearch" type="search" placeholder="bijv. remblokken, Launch, Bosch…" autocomplete="off"></label>
<label>Categorie <select id="catSub"><option value="">Alle / All</option>{opts}</select></label>
<label>Type <select id="catKind"><option value="">Alle resultaten</option><option value="product">Direct product</option><option value="search">Zoekresultaat</option></select></label>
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
rows=""
for cat,path,title,desc,icon,kw in CATS:
    items=[e for e in entries if e["category"]==cat][:10]
    rows+=f'<h2 class="rowtitle"><a href="{path}">{esc(cat)}</a> <small>({counts[cat]})</small></h2><div class="carousel">'+"".join(card(e,icon) for e in items)+'</div>'
index=head("Auto onderdelen, OBD2 & gereedschap catalogue | MecanoCars",
 "MecanoCars catalogue: 1.942 keuzes in auto onderdelen, OBD2 scanners, autogereedschap en auto accessoires op Amazon.nl. Plus gratis auto verkopen in Europa.",
 "catalogue.html")+f'''
<section class="cathead"><span class="kicker">MecanoCars catalogue</span><h1>Auto onderdelen, OBD2 &amp; gereedschap</h1>
<p>{len(entries)} keuzes om te vergelijken op Amazon.nl — remblokken, oliefilters, OBD2 scanners, doppensets en meer. Car parts, diagnostics, tools and accessories.</p>{DISC}</section>
<section class="fitment-finder" aria-labelledby="fitmentTitle">
<div><span class="kicker">Parts finder</span><h2 id="fitmentTitle">Find parts for your exact car</h2>
<p>Build a targeted Amazon.nl search using your vehicle details. This is a search helper, not a compatibility check.</p></div>
<form id="fitmentForm" class="fitment-form">
<label>Make <input name="make" autocomplete="off" placeholder="e.g. Mercedes-Benz" required></label>
<label>Model <input name="model" autocomplete="off" placeholder="e.g. Sprinter" required></label>
<label>Year <input name="year" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="e.g. 2019" required></label>
<label>Engine / code <input name="engine" autocomplete="off" placeholder="e.g. 2.2 CDI / OM651"></label>
<label>Part or OE number <input name="part" autocomplete="off" placeholder="e.g. brake pads / OE number" required></label>
<button class="fitment-submit" type="submit">Search matching parts on Amazon.nl ↗</button>
</form>
<p class="fitment-warning">Important: Amazon search results do not prove fitment. Before purchase, confirm the exact OE number and compatibility with the seller or manufacturer. No vehicle compatibility is claimed by MecanoCars.</p>
<p id="fitmentStatus" class="fitment-status" role="status" aria-live="polite"></p>
</section>
<div class="catgrid">{catcards}</div>
{rows}
<section class="sellband"><div><h2>Auto verkopen? Gratis adverteren</h2><p>Publish your car for free across Europe — no listing fee, no sale commission at launch.</p></div><a class="btn" href="index.html#sell">Create a free listing →</a></section>
'''+FOOT
(ROOT/"catalogue.html").write_text(index); print("catalogue.html", len(index))
# sitemap + robots
urls=["","listings.html","catalogue.html"]+[c[1] for c in CATS]+["vehicle-report.html","services.html","account.html"]
sm='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
for u in urls: sm+=f"<url><loc>{BASE}/{u}</loc><changefreq>weekly</changefreq></url>\n"
sm+="</urlset>\n"; (ROOT/"sitemap.xml").write_text(sm)
(ROOT/"robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n")
print("sitemap", len(urls))
