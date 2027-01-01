# MecanoCars — European P2P Car Marketplace: plan + first deliverable
Date: 2027-01-01 · Status: LIVE at https://cars-marketplace.pages.dev (separate Cloudflare Pages project, repo mohamedbomadian36/cars-marketplace). Main site untouched.

## 1. What exists today (inspected)
- Main site: https://quant-extreme.pages.dev (Cloudflare Pages, MecanoData v116).
- Its GitHub repo was deleted by owner decision on 2027-01-01; local copy remains
  in ~/workspace/mecano-data/. The marketplace must NOT be added to that codebase.
- No custom domain is known/connected yet, so `cars.<domain>` cannot exist until
  Mohamed provides/registers a domain and DNS access. Until then the safe address
  is a separate Cloudflare Pages project (e.g. mecanocars.pages.dev).

## 2. Isolated architecture (proposed, safest)
- NEW separate GitHub repo (e.g. `mecanocars`) — nothing shared with MecanoData.
- NEW Cloudflare Pages project for the frontend; custom domain `cars.<domain>`
  attached only to this project. Main site keeps its own project/domain.
- Backend: Cloudflare Workers (API) + D1 (listings/users/transactions/reports)
  + R2 (genuine seller photos, with EXIF strip + size/type validation).
- Auth: email-OTP accounts (private vs dealer), dealer verification
  (company registration/VAT check) before a dealer badge is shown.
- Messaging: in-platform threads, contact details hidden until both sides agree;
  rate limits + report/block from day one.
- Money: commission invoiced on completed sale. Do NOT hold buyer funds
  (escrow = payment licence risk in EU). If card payments are wanted later:
  Stripe Connect with KYC, owner decision + legal review first.
- Legal/GDPR/DSA: privacy policy, terms, seller identity rules, notice-and-action
  for fraud reports, consumer-law distinction private vs dealer, cookie consent.
  Needs owner + legal review before public launch. No legal advice claimed here.

## 3. Vehicle data — real only
- Seller-declared data labelled as such; genuine photos required (enforced).
- VIN: ISO 3779 format validation now; checksum advisory (EU VINs may lack it).
  Paid VIN-history providers (e.g. AutoRef/carVertical-type) only with owner
  approval + API key via secure flow — never invented history.
- NL plate check: RDW open data (CC0) integrated in first deliverable.
  Other countries: only official/open registers where legally available.

## 4. Commission (PROPOSED, owner to confirm)
4% under €5,000 · 3% €5,000–€20,000 · 2% above · min €99 · max €999.
Shown to seller before publishing and recorded per transaction.

## 5. First deliverable (built, local, tested)
~/workspace/cars-marketplace/ — open index.html locally.
- Starts EMPTY (zero fake listings). Profile (private/dealer, country, email).
- Sell flow: make/model/year/price/km/country/fuel/gear, VIN validation,
  RDW plate verification, genuine-photo upload, commission preview.
- Search: make/model/country/fuel/year/price/km filters.
- Listing cards, message seller, fraud report, mark sold + commission record,
  admin report view. 5 languages (EN/NL/FR/ES/DE), mobile-first, 48px targets.
- Data in browser localStorage only — clearly labelled; real multi-user
  accounts/messages require the isolated backend in §2.
- Tests: `node test-core.mjs` (VIN, commission, filters, listing validation).

## 6. Roadmap after owner approval
1. Domain + new repo + separate Pages project (preview only, no public launch).
2. Workers API + D1 + R2 + email-OTP auth; migrate local flows server-side.
3. Dealer verification, moderation queue, fraud signals (duplicate photos/VIN).
4. Transaction flow + commission invoicing; payment provider decision.
5. VIN-history provider decision; more country registers where legal.
6. Legal texts, GDPR/DSA compliance, then public launch decision.

## 7. What I need from Mohamed
1. Domain name (existing or to register) for cars.<domain>.
2. Approval to create the NEW separate repo + Pages project (preview only).
3. Commission % confirmation (proposal in §4) and launch countries.
4. Cloudflare access route already used for the main site (no keys in chat).
Nothing is deployed or merged without his approval.

## 8. Partner services / affiliate (added 2027-01-01, verified on official pages)
Revenue split: (1) marketplace commission on completed sales, (2) affiliate
commissions, (3) post-sale parts/services. Affiliate ≠ sale commission.
- carVertical: per report, rate on joining, 90-day cookie, monthly from €50.
- EUROCOC: up to €20/sale, 60-day cookie, free, min payout €100 by the 15th.
- CertifyCar: per order via ?partner=CODE (no cookies), amount on activation.
- wijkopenautos.nl: success-based per referred car sold, amount by agreement
  (affiliate@auto1.com); cookie duration NOT stated officially (30d unverified).
- webuyanycar UK: CPA via Rakuten. Euro Car Parts UK: per sale via Awin, free.
- Built: Partner Services section + per-listing buttons (history/COC/inspection/
  parts), affiliate disclosure, rel="sponsored", click log (clicks earn €0),
  owner tracking-link settings, commission ledger ONLY with partner confirmation
  reference. No affiliate account/link held yet — buttons open official programme
  pages and earn €0 until Mohamed joins (start: carVertical, EUROCOC, CertifyCar)
  and saves his links. Example math (100×€30×20%=€600) is illustrative only.
- Status: published preview https://cars-marketplace.pages.dev (separate Pages
  project + repo mohamedbomadian36/cars-marketplace); backend still pending.
