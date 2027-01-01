# MecanoCars — Roadmap / خطة الطريق

Live: https://cars-marketplace.pages.dev · Repo: mohamedbomadian36/cars-marketplace
Policy: free listing, no sale commission at launch, Europe-only, real listings/photos only, no fake data.
No dates or revenue are promised here. A phase moves only when its blocker is cleared and verified live.

## Done already
- Marketplace with shared backend (Cloudflare Pages + D1 + R2), accounts, private messages, Seller Centre, moderation/admin, reports.
- Password login, integrated email Send code (sign-in + registration), optional TOTP 2FA, mandatory email verification enforced once a verified sending domain is active.
- Vehicle report dashboard (damage map/carousel, mileage, CO₂, theft, legal, market) with honest empty states + labelled example preview.
- Amazon car-parts catalogue (1,942 entries, tag mecanocarseu-21), SEO pages, sitemap/robots, share texts, Facebook post published.
- Automano affiliate active (40%, aff=cars-marketplace-pages-dev). Amazon PartnerNet active.
- Sell page for private sellers/dealers, JSON-LD, listing share links, phone photo compression.
- Email-status + waitlist: registration is not a dead-end while code delivery is owner-only.
- Native marketplace products with secure R2 photo uploads (ChatGPT PR #9 integrated by Rosco, migration renumbered 0010): seller-only upload, genuine JPEG/PNG/WebP, private until product approved.
- Dealer Batch 1 sent 2027-01-01 to Autobedrijf Alert + de Pee (email) and Dromen (form); 2027-01-02 Hyundai Motorprim Mataró via Movento info@movento.es. No replies yet (Gmail checked 2027-01-02). WhatsApp-ready links prepared for 2B-Car, Car One BCN, Rmotion (docs/DEALER-TARGETS-BATCH1.md); Willemsbrug/Tijmons/QUADIS/ŠKODA/MM Grup phone-or-form only, no general email published.
- ADMIN_TOKEN rotated by Mohamed in Cloudflare Pages Production on 2027-01-01; redeploy triggered so the new secret takes effect for admin moderation.

## Phase 1 — Verified domain + OTP for all users
- Goal: verification codes delivered to every user, mandatory verification fully enforced.
- Next step: Mohamed buys/uses a domain he owns, verifies it in Resend (DNS records), then OTP_FROM_EMAIL changes to that domain's sender.
- Who: Mohamed (domain + DNS, one step at a time) → Rosco changes sender + tests live.
- Blocker: no verified sending domain yet; onboarding@resend.dev only delivers to the site owner.

## Phase 2 — First real listings + moderation proof
- Goal: a real seller lists a real car with photos, it is approved, visible on another device, buyer messages seller.
- Next step: complete the first real listing proof using the rotated ADMIN_TOKEN: real seller, genuine car/photos, moderation approval, public visibility on another device, buyer-to-seller messaging, sold-state and report flow.
- Who: Mohamed supplies the genuine listing and uses the secret in the admin page; Rosco verifies the end-to-end flow.
- Blocker: no verified real listing has completed the full proof yet.

## Phase 3 — Seller/dealer recruitment NL/ES
- Goal: small/medium garages and private sellers in Netherlands and Spain list real cars free.
- Next step: Mohamed taps WhatsApp links for 2B-Car/Car One BCN/Rmotion; form retries for QUADIS/ŠKODA/Willemsbrug via live browser if approved; wait for replies from Alert/de Pee/Dromen/Movento.
- Who: Mohamed/Rosco handle replies and follow-up; one follow-up maximum.
- Blocker: awaiting dealer responses.

## Phase 4 — Partner approvals + tracking links
- Goal: real referral links integrated with disclosure, commission only on partner-confirmed sales.
- Pending: Awin AUTO1 NL/ES (€100/valid booking) + AUTODOC NL/ES/BE, TradeTracker (Winparts etc.), EUROCOC, carVertical, CertifyCar, VehicleScore, Motorscan, Autocertif, Auto China.
- Next step: daily approval watches already running; on approval generate official tracking link, test it, integrate.
- Who: partners decide → Rosco integrates and reports.
- Blocker: approvals pending; never use ordinary URLs as affiliate links.

## Phase 5 — Amazon sales → Creators API
- Goal: official Amazon prices/photos/ratings in the catalogue.
- Next step: first 3 referred orders (site review), then 10 qualifying sales in 30 days unlock Creators API.
- Who: traffic/sharing (Mohamed + Rosco) → Rosco integrates API after approval.
- Blocker: sales volume; until then no stored prices/images/ratings, no self-purchase.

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
