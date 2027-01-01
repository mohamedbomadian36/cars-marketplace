# Native product catalogue — implementation notes

## Implemented in this branch
- `migrations/0008_marketplace_products.sql and `migrations/0009_marketplace_product_images.sql`` creates a native EUR product inventory for spare parts, tyres/wheels, diagnostics/electronics, tools/equipment and accessories.
- `GET /api/marketplace/products` returns only active products with positive stock; supports category and text search.
- `GET /api/marketplace/products?mine=1` returns the signed-in seller's own listings.
- `POST /api/marketplace/products` lets signed-in private sellers and dealers submit a product. New products start in `pending`.
- `POST /api/marketplace/products` with `sellerAction` supports owner-only pause, resume and remove transitions.
- Admin moderation uses `GET /api/marketplace/products?admin=pending` and POST `adminAction=approve|reject`, protected by the server-side `ADMIN_TOKEN`.
- `marketplace-products.html` provides public search, seller submission and seller inventory controls.
- `admin-marketplace-products.html` provides a token-protected moderation UI; the token is kept in page memory only.

## Data quality and security
- Prices are stored as integer euro cents, never trusted from a future browser cart.
- Fitment is explicitly labelled seller supplied and unverified. No VIN decoder or compatibility provider is claimed.
- Product photos are uploaded by authenticated private sellers/dealers to the configured R2 bucket. The API checks JPEG/PNG/WebP file signatures, enforces a 4 MB limit and upload rate limit, and records seller ownership in D1. A seller can attach only their own unused upload. Public image reads are allowed only after the linked product is approved and in stock.
- Product publishing requires an authenticated private seller or dealer account.
- Public API excludes pending, rejected, paused and removed listings.
- Seller lifecycle actions are constrained to the seller's own product rows.

## Deployment and database
The D1 migration is not automatically applied by a Pages deployment. Before testing seller submissions against production/preview D1, confirm the Cloudflare account and database binding, then apply:
```sh
npx wrangler d1 migrations apply marketplace --remote
```
Do not apply to a different database. Check `wrangler.toml` and the selected Cloudflare account first.

## Not yet implemented
- Native cart/order creation and checkout for these product rows.
- Shipping price calculation, carrier labels, tracking and seller shipment notifications.
- Payment provider onboarding, payment intents, signed webhooks, refunds, disputes and seller payouts.
- Multi-seller order splitting and transactional inventory reservation.
- Provider-verified vehicle fitment, VIN decoding and vehicle-specific catalogue data.
- Product editing and moderator photo inspection/rejection tools.
- Automated tests for D1 runtime behaviour.

Live checkout and payouts must remain disabled until these pieces and the legal/payment-provider prerequisites have passed review.
