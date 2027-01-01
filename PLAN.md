# MecanoCars — free Europe-only car marketplace

Date: 2027-01-01 · Status: LIVE at https://cars-marketplace.pages.dev
Repo: mohamedbomadian36/cars-marketplace (separate Cloudflare Pages project).

## Launch policy (owner decision, supersedes earlier proposals)
- Listing a car is FREE for private sellers and dealers.
- NO marketplace commission on vehicle sales at launch. The earlier proposed
  commission tiers are withdrawn and must not be re-added without a new
  explicit owner decision.
- Europe only: supported European country codes are enforced in the browser,
  in core.js and again in the API. Non-European submissions are rejected.
- Real listings only: genuine seller photos required, every submission starts
  as pending and only approved listings are public. No fake/sample cars.
- Affiliate/partner monetization UI was removed from the launch pages by the
  same decision. Partner programme accounts may exist, but no affiliate links
  are shown on the site until the owner decides otherwise.

## What is live
- Shared backend: Cloudflare Pages Functions API (`functions/api/[[path]].js`)
  with D1 database `marketplace` (binding `DB`) and R2 bucket `marketplace`
  (binding `PHOTOS`), declared in `wrangler.toml`.
- Submit listing with genuine JPG/PNG/WebP photos (max 4 MB each, 8 photos),
  rate limit 5 submissions per IP per hour, seller email and full VIN are
  never returned in public responses.
- Public search/listings read approved listings from the shared API, so a car
  approved in one country is visible in another.
- Admin moderation: pending list + approve/reject, protected by the
  `ADMIN_TOKEN` Cloudflare secret (never in this repo or chat). Until that
  secret is set, submissions stay pending and nothing can be approved.
- RDW (NL official register, CC0) plate check in the sell form.

## Not yet built
- Accounts/email-OTP login, verified dealer badges, in-platform messaging,
  payments/escrow (not planned at launch; holding buyer funds needs a payment
  licence), custom domain `cars.<domain>` (needs owner's domain + DNS).
- Legal texts (privacy/terms/GDPR/DSA) need owner + legal review before a
  public launch push.

## Tests
CI (`.github/workflows/test.yml`): `node --check` on core/app/cloud-api/
cloud-listings/listings, then `node test-core.mjs` (VIN, Europe-only country
rules, filters, listing validation, sorting).
