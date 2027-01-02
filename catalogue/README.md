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

- Total: **1979 entries** (17 product, 1962 search)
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

This dataset is stored in GitHub for review. It is **not** wired into the
live homepage/services pages: Mohamed asked to prepare for review, not to
publish unverified products, and to publish the verified 10 only after his
phone confirmation. A visual catalogue page (cards/carousels, placeholder
panels instead of fake images, no unverified prices/ratings) can render
from `products.json` once he approves.
