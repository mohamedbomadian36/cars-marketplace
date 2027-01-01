# Cloudflare setup — shared real car listings

The new Pages Function serves shared listings from D1 and genuine photos from R2.
All seller submissions start as pending; only approved listings are public.

## 1. Create resources
In the Cloudflare account that owns cars-marketplace.pages.dev:
1. Workers & Pages → D1 SQL Database → Create database named cars-marketplace.
2. Open its Console and execute all SQL in migrations/0001_init.sql.
3. R2 Object Storage → Create bucket named cars-marketplace-photos.

## 2. Bind resources
Open Workers & Pages → cars-marketplace → Settings → Functions:
- D1 database binding variable name DB → select cars-marketplace.
- R2 bucket binding variable name PHOTOS → select cars-marketplace-photos.
Under Settings → Variables and Secrets add secret ADMIN_TOKEN with a long random value.
Never put this token in GitHub or chat.

## 3. Deploy
After merging the code to main, wait for the connected Pages deployment.
Test GET https://cars-marketplace.pages.dev/api/listings .
If bindings are missing, the API returns HTTP 503 rather than pretending to save.

## 4. Moderate submissions
Use a trusted terminal. Keep the token private:
```bash
export SITE="https://cars-marketplace.pages.dev"
read -s -p "Admin token: " ADMIN_TOKEN; echo
curl -H "Authorization: Bearer $ADMIN_TOKEN" "$SITE/api/admin/pending"
# Inspect the real seller, photos and vehicle details before approving:
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" "$SITE/api/admin/listings/PASTE_ID/approve"
unset ADMIN_TOKEN
```

The pending endpoint includes private seller email. Do not publish or share its response.

## 5. Cross-device test
Submit a real vehicle with genuine photos on one device, approve it, then open
/listings.html on another device or private browser session. The approved car
and its R2-hosted photo should appear.

## Scope and safeguards
- Public responses do not include seller email or full VIN.
- JPG, PNG and WebP only; maximum 4 MB each and 8 photos per listing.
- Basic rate limit: five submissions per IP per hour.
- This MVP has moderation, but not yet account login, secure messaging,
  dealer/VAT verification, payments, or legal launch readiness.
