# MecanoCars Amazon.nl affiliate catalogue dataset

Generated 2027-01-01 at Mohamed's request: at least 1000 products for the
MecanoCars Amazon affiliate catalogue, tracking ID `mecanocarseu-21`.

**Affiliate disclosure (required clearly near the links on any page that
renders these entries):**

> As an Amazon Associate I earn from qualifying purchases.

Darija: MecanoCars مشارك في برنامج Amazon Associates وكنربحو عمولة من
المشتريات المؤهلة عبر روابط Amazon.nl، بلا حتى تكلفة زايدة عليك.

## Honest limit — read this first

Amazon.nl bot-blocks our browser (non-interactive 500 page; product-page
fetch returns HTTP 403) and the search index for Amazon.nl product pages is
~290 days stale. We therefore **cannot verify 1000 individual products**
with live price, image, star rating or stock, and nothing here invents
ASINs, prices, ratings, images or stock status.

The dataset contains two entry types:

| Type | Meaning | Verified |
|---|---|---|
| `product` | Real ASIN copied from a search-indexed Amazon.nl product page (seed shortlist of 10 + 7 reserves, 2027-01-01). Link: `https://www.amazon.nl/dp/<ASIN>?tag=mecanocarseu-21`. Price/availability explicitly **not verified**. | No — Mohamed checks on his phone before publishing |
| `search` | A real Dutch buyer search query on Amazon.nl with the affiliate tag. Link: `https://www.amazon.nl/s?k=<query>&tag=mecanocarseu-21`. The buyer lands on live Amazon.nl results, where Amazon itself shows current price, stock and ratings. | No — by design; Amazon shows the live data |

Search entries are **not** claimed to be individual verified products.
They are curated, useful catalogue entries (brand + product type, in Dutch)
across OBD2 diagnostics, mechanic tools, spare parts and car accessories.
For spare parts there is **no fitment claim** for any specific car: the
buyer verifies make, model, year, engine and OE number before buying.

## Files

- `products.json` — full dataset with metadata, counts and entries.
- `products.csv` — same entries, spreadsheet-friendly.
- `generate-catalogue.py` — deterministic generator; edit the brand/type
  lists and rerun to regenerate or extend:

  ```sh
  python3 catalogue/generate-catalogue.py
  ```

  The generator asserts: at least 1000 entries, every URL carries
  `tag=mecanocarseu-21`, and no duplicate search queries.

## Counts (2027-01-01 generation)

- Total: **1942 entries** (17 product, 1925 search)
- OBD2 Diagnostics: 244
- Mechanic Tools: 562
- Spare Parts: 692
- Car Accessories: 444

## Commission note

Official PartnerNet NL fee table checked 2027-01-01: Car & Motorbike
**10%** standard commission; Electronics and other categories 6%. Amazon
assigns each product's category, so some accessories may earn 6%.

## Upgrade path: search entry → verified product

1. Mohamed opens the affiliate link on his phone.
2. He confirms: product exists, in stock, today's price (and rating/review
   count if shown).
3. That entry becomes `type="product"` with the real ASIN, the verified
   price and the verification date; only then may a card show price/rating.
4. Unavailable products are removed, never replaced with invented ones.

## Publishing status

The dataset is now rendered by `/catalogue.html` from `catalogue/products.json`.
The page provides live search, category/type filters and pagination for all
1,942 entries. The 17 ASIN candidates display their research titles and
identifiers, but are explicitly marked unverified. The 1,925 search entries
are presented as Amazon search links, never misrepresented as individual
products.

## Product photos and live details

The visual page includes a server-side Amazon Creators API integration at
`/api/catalogue?asins=...`. It requests official Amazon.nl images, item
titles, brand, features, technical information and current offer data in
batches of up to 10 ASINs. Credentials are never sent to the browser.

Before enabling it, all of the following are required:

1. The Amazon Associates account must be fully accepted. Amazon's current
   Creators API onboarding says API access requires qualifying sales in the
   preceding 30 days; check the current eligibility shown in Associates
   Central. The primary account owner must register the Creators API app.
   Official guide: https://affiliate-program.amazon.com/creatorsapi/docs/en-us/onboarding/register-for-creators-api
2. Add Cloudflare Pages secrets `AMAZON_CREATORS_CLIENT_ID`,
   `AMAZON_CREATORS_CLIENT_SECRET`, and `AMAZON_PARTNER_TAG` (the
   Netherlands tag is `mecanocarseu-21`).
3. Obtain Amazon's express prior written approval to use Product Advertising
   Content on a site designed for mobile devices, then set the ordinary
   Cloudflare environment variable `AMAZON_CREATORS_MOBILE_APPROVED=true`.
4. Keep Amazon image URLs and product content live; do not copy product
   images into the repository or persist/cache them. The API proxy uses
   `Cache-Control: no-store`.

Until approval and credentials are configured, cards show a clear photo
placeholder and current price/availability remain unclaimed. Do not scrape
Amazon product pages or reuse images from third-party sellers.

