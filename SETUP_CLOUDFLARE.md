# Cloudflare setup — free Europe-only shared car listings

Launch policy: listing a car is free for private sellers and dealers. The marketplace charges no commission on vehicle sales at launch. Only supported European country codes are accepted by the API.

The new Pages Function serves shared listings from D1 and genuine photos from R2.
All seller submissions start as pending; only approved listings are public.

## 1. Create resources
In the Cloudflare account that owns cars-marketplace.pages.dev:
Done on 2027-01-01: D1 database `marketplace` and R2 bucket `marketplace`
(free tier) were created in the account that owns cars-marketplace.pages.dev.
The function creates the account, listing, conversation, message and report tables idempotently on first use, and adds missing city and owner columns for existing deployments. SQL migrations are supplied in `migrations/0001_init.sql` through `migrations/0004_listing_reports.sql`.

## 2. Bind resources
Bindings are declared in wrangler.toml (source of truth):
- D1 binding DB → database `marketplace`.
- R2 binding PHOTOS → bucket `marketplace`.
Remaining manual step: Workers & Pages → cars-marketplace → Settings →
Variables and Secrets → add secret ADMIN_TOKEN with a long random value
chosen by the owner. Until it is set, admin endpoints return 401 and
submissions safely stay pending.
Never put this token in GitHub or chat.

## 3. Deploy
After merging the code to main, wait for the connected Pages deployment.
Test GET https://cars-marketplace.pages.dev/api/listings .
If bindings are missing, the API returns HTTP 503 rather than pretending to save.

## 4. Accounts and private messaging
- Buyers, private sellers and dealers can create accounts with an email and a password of at least 12 characters.
- Passwords are stored as PBKDF2-SHA-256 hashes with per-user random salts; session cookies are Secure, HttpOnly and SameSite=Lax, with a 30-day lifetime.
- Sellers must be signed in with a private seller or dealer account to publish. The listing owner is linked to the account; seller email is not public.
- Buyers can start a private conversation from eligible approved listings. Only the buyer and listing owner can read or send messages in that conversation.
- Email ownership is not verified yet. Do not treat account emails as verified identities. Password reset, email verification and message email/push notifications are not implemented yet.
- Signed-in sellers can review their own listings in Seller centre and mark approved cars as sold. Sold cars disappear from public search.
- Signed-in users can report approved listings for suspected scams, incorrect details, duplicates, prohibited content or other concerns. Each user can report a listing once. Admins can review and resolve reports in `admin.html` or use `GET /api/admin/reports`, protected by the private `ADMIN_TOKEN`.
- Private moderation page: `https://cars-marketplace.pages.dev/admin.html`. The token is held in page memory only and is not stored in browser storage.
- Older listings without an account owner cannot use the new private messaging flow.

## 5. Moderate submissions
Use a trusted terminal. Keep the token private:
```bash
export SITE="https://cars-marketplace.pages.dev"
read -s -p "Admin token: " ADMIN_TOKEN; echo
curl -H "Authorization: Bearer $ADMIN_TOKEN" "$SITE/api/admin/pending"
# Inspect the real seller, photos and vehicle details before approving:
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" "$SITE/api/admin/listings/PASTE_ID/approve"
# or reject: .../api/admin/listings/PASTE_ID/reject
unset ADMIN_TOKEN
```

The pending endpoint includes private seller email. Do not publish or share its response.

## 6. Cross-device test
Submit a real vehicle with genuine photos on one device, approve it, then open
/listings.html on another device or private browser session. The approved car
and its R2-hosted photo should appear.

## Scope and safeguards
- Europe-only launch; the API rejects country codes outside the supported European country allowlist.
- No listing fees and no marketplace commission on vehicle sales at launch.
- Public responses do not include seller email or full VIN.
- JPG, PNG and WebP only; maximum 4 MB each and 8 photos per listing.
- City-level search and approximate city map markers; exact seller addresses are never collected or shown.
- Basic rate limit: five submissions per IP per hour.
- This MVP has accounts, private messaging, seller listing management and report intake. Email verification, password recovery, notifications, dealer/VAT verification, payments, and legal launch readiness remain outstanding.
