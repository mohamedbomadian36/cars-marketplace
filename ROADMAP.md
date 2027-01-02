# MecanoCars — Roadmap / خطة الطريق

Live: https://cars-marketplace.pages.dev · Repo: mohamedbomadian36/cars-marketplace
Policy: free listing, no sale commission at launch, Europe-only, real listings/photos only, no fake data.
No dates or revenue are promised here. A phase moves only when its blocker is cleared and verified live.

## Done already
- Marketplace with shared backend (Cloudflare Pages + D1 + R2), accounts, private messages, Seller Centre, moderation/admin, reports.
- Password login, integrated email Send code (sign-in + registration), optional TOTP 2FA, mandatory email verification enforced once a verified sending domain is active.
- Vehicle report dashboard (damage map/carousel, mileage, CO₂, theft, legal, market) with honest empty states + labelled example preview.
- Amazon car-parts catalogue (1,979 entries, tag mecanocarseu-21), SEO pages, sitemap/robots, share texts, Facebook post published.
- Automano affiliate active (40%, aff=cars-marketplace-pages-dev). Amazon PartnerNet active.
- Sell page for private sellers/dealers, JSON-LD, listing share links, phone photo compression.
- Email-status + waitlist: registration is not a dead-end while code delivery is owner-only.
- Saved searches + in-app new-match badges (2027-01-02): buyers save listing filters, account shows total/new matches since last viewed, delete supported. Email alerts wait for verified domain (Phase 1).
- Seller listing stats (2027-01-02): detail views counted once per visitor per day (own views excluded), Seller Centre shows views/favourites/conversations per car.
- Favourites + in-app price-drop badges (2027-01-02): buyers save approved cars, price at save stored, account panel shows drop since saved. Email alerts wait for verified domain (Phase 1).
- Native marketplace products with secure R2 photo uploads (ChatGPT PR #9 integrated by Rosco, migration renumbered 0010): seller-only upload, genuine JPEG/PNG/WebP, private until product approved.
- Dealer Batch 1 approved by Mohamed and sent 2027-01-01 to 3 dealers (Autobedrijf Alert and Autobedrijf de Pee by email, Autobedrijf Dromen by contact form); remaining dealers are phone-only or their sites/forms were unreachable.
- ADMIN_TOKEN rotated by Mohamed in Cloudflare Pages Production on 2027-01-01; redeploy triggered so the new secret takes effect for admin moderation.

## Phase 1 — Verified domain + OTP for all users
- Goal: verification codes delivered to every user, mandatory verification fully enforced.
- Next step: Mohamed buys/uses a domain he owns, verifies it in Resend (DNS records), then OTP_FROM_EMAIL changes to that domain's sender.
- Who: Mohamed (domain + DNS, one step at a time) → Rosco changes sender + tests live.
- Blocker: no verified sending domain yet; onboarding@resend.dev only delivers to the site owner.

## Phase 2 — First real listings + moderation proof
- Goal: a real seller lists a real car with photos, it is approved, visible on another device, buyer messages seller.
- Next step: rotate ADMIN_TOKEN to a value Mohamed chooses (current generated value is unknown), then first real listing.
- Who: Mohamed (choose token securely, list/approve) → Rosco verifies end-to-end.
- Blocker: ADMIN_TOKEN usability, 0 real listings.

## Phase 3 — Seller/dealer recruitment NL/ES
- Goal: small/medium garages and private sellers in Netherlands and Spain list real cars free.
- Next step: Mohamed approves Dealer Batch 1 (docs/DEALER-TARGETS-BATCH1.md), then send via official contact pages.
- Who: Rosco/ChatGPT prepare → Mohamed approves sending.
- Blocker: none technical; needs approval per batch. No scraping of large portals.

## Phase 4 — Partner approvals + tracking links
- Goal: real referral links integrated with disclosure, commission only on partner-confirmed sales.
- Pending: Awin AUTO1 NL/ES (€100/valid booking) + AUTODOC NL/ES/BE, TradeTracker (Winparts etc.), EUROCOC, carVertical, CertifyCar, VehicleScore, Motorscan, Autocertif, Auto China.
- Next step: daily approval watches already running; on approval generate official tracking link, test it, integrate.
- Who: partners decide → Rosco integrates and reports.
- Blocker: approvals pending; never use ordinary URLs as affiliate links.

## Phase 5 — Amazon sales → Creators API
- Goal: official Amazon prices/photos/ratings in the catalogue.
- Status 2027-01-02: Associates final acceptance pending; affiliate links + disclosure live; Creators API ready-but-disabled, no credentials, no scraped prices/images/ratings/stock.
- Next step: 3 qualifying sales in 180 days → site review/final acceptance → 10 qualifying sales in 30 days → Creators API credentials.
- Who: traffic/sharing (Mohamed + Rosco) → Rosco integrates API only after approval + tested credentials.
- Blocker: sales volume; no self-purchase. Native marketplace orders continue independently (pay-on-arrangement, no online payment until Stripe/legal decision).

## Phase 6 — Vehicle report data provider
- Goal: real damage/mileage/theft/market data in the report dashboard.
- Next step: carVertical/Automano affiliate approval or licensed API agreement.
- Who: partner decision → Rosco/ChatGPT integrate data model already built.
- Blocker: no licensed provider yet; records are never invented.

## Phase 7 — Traffic / SEO / social
- Goal: buyers and sellers find MecanoCars.
- Next step: Google Search Console sitemap submission, regular Facebook/WhatsApp sharing with approved texts, dealer recruitment (Phase 3).
- Who: Mohamed approves posts → Rosco prepares/publishes.
- Blocker: SEO takes weeks; first sales come from sharing and real listings.

## Phase 8 — Payments / commission legal decision
- Goal: decide if/when MecanoCars takes payment or commission (ChatGPT draft PR #7 checkout plan; PR #8 native product catalogue draft).
- Next step: Mohamed decision + legal/provider review (e.g. Stripe Connect, tax, disputes) before any payment code goes live.
- Who: Mohamed decides → Rosco/ChatGPT build only after approval.
- Blocker: legal/provider decision; current launch stays free, no sale commission.

## Phase 9 — Custom domain
- Goal: MecanoCars on Mohamed's own domain, e.g. cars.<domain>.
- Next step: Mohamed provides/buys main domain (also unlocks Phase 1), Rosco connects subdomain in Cloudflare.
- Who: Mohamed (domain) → Rosco (DNS/Pages setup + verify).
- Blocker: no custom domain yet; interim cars-marketplace.pages.dev.

## Audit 2027-01-02 (ChatGPT mandate)
- Verified: favourites save/remove/price-drop, saved searches, seller stats, orders/inventory, auth/core/i18n/products/images tests all pass (see docs/AUDIT-2027-01-02.md).
- Catalogue: 1,979 entries, 0 prices/ratings/stock/images stored or shown; "Price on Amazon.nl" only.
- PR #5/#6: duplicate visual-catalogue drafts, superseded by live catalogue on main — closed. PR #7: checkout plan draft, kept open pending legal/provider decision; online payments disabled.
- Email verification: code ready; blocker is a domain Mohamed controls (.cat/.eu.org pending) + Resend DKIM/SPF/MX/DMARC DNS (docs/DOMAIN-AND-RESEND.md), then OTP_FROM_EMAIL change + non-owner test.
- First real listing: prep checklist in docs/AUDIT-2027-01-02.md; 0 real listings, no fake listing created.

## Catalogue genuine photos — OBD2 first (2027-01-02)
- 3 genuine licensed OBD2 photos live (MaxScan OE509 public domain; ELM327 Bluetooth CC BY 3.0 Losch; Mini ELM327 CC BY-SA 4.0 Mochica00), attribution + source/licence stored per entry.
- Current main-branch dataset (2027-01-02): 1,979 entries (1,962 search entries + 17 ASIN entries); 272 OBD2 entries. All 17 ASIN entries remain unverified; none has a verified price, rating or stock value.
- Three OBD2 entries have genuine licensed photos with source/licence/attribution metadata. The other 269 OBD2 entries use labelled placeholders.
- Autel: 35 search entries across 11 series; all 35 currently use labelled placeholders. There are 0 Autel ASIN products and 0 verified Autel products. Do not reuse the MaxScan OE509 photo as a generic Autel image.
- Next: source exact-model licensed images for Autel and other OBD2 devices; verify ASINs only against Amazon-approved sources/Creators API after credentials and programme approval. Then extend the same provenance checks to tools, spare parts and accessories.
