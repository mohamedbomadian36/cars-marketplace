# ADMIN_TOKEN rotation + first-listing proof (Phase 2)

Current state: `ADMIN_TOKEN` secret exists in Cloudflare Pages Production+Preview, but its generated value is unknown to Mohamed and Rosco, so nobody can sign in to /admin. Rotate before the first real listing approval. Never put the token in chat, GitHub, or this repo.

## Rotate (Mohamed, ~2 minutes)
1. Choose a long random token (password manager generator, 32+ characters). Keep it only in your password manager.
2. Cloudflare dashboard → Workers & Pages → cars-marketplace → Settings → Variables and secrets → Production → edit `ADMIN_TOKEN` → paste new value → Save. Repeat for Preview if wanted.
3. Redeploy: Deployments → latest → Retry deployment (or push any commit). Secrets take effect on new deployments.
4. Open https://cars-marketplace.pages.dev/admin, paste token, confirm pending queue loads (empty is fine). Wrong token must show an error.

## First real listing proof checklist
- [ ] Seller account (private/dealer) created, email verified when delivery allows
- [ ] Real car, genuine photos, correct price/km/city/country (Europe only)
- [ ] Listing submitted → status pending, not public
- [ ] Admin approves in /admin with rotated token
- [ ] Listing visible in /listings on a second device/browser
- [ ] Buyer account sends private message, seller receives it in inbox
- [ ] Mark as sold removes it from public search
- [ ] Report flow tested on the listing, admin dismisses/resolves
Record date + listing ID here after proof. No fake/test car may stay public.
