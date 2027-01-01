# Native MecanoCars store and checkout foundation

## What is implemented in this branch

- `store.html`: first-party store UI for merchant-owned native products.
- `store.js`: product search, category filter, and add-to-cart interactions.
- `cart.html` / `cart.js`: in-site cart review, quantity editing, removal, and a fail-closed checkout action.
- `GET /api/store/products`: returns active, in-stock native merchant products from D1.
- `GET /api/store/products?mine=1`: seller-only inventory and moderation status view.
- `PUT /api/store/products?id=<id>`: owner-only product editing; edits return to moderation.
- Seller lifecycle actions: pause an active listing, resume a paused listing, or withdraw an owned draft/active/paused product.
- `migrations/0005_native_store.sql`: native product, order, order-item, and payment-event schema.
- `POST /api/checkout/session`: explicit disabled gate. It never creates a charge or claims checkout succeeded.
- Homepage navigation now makes the MecanoCars native store the primary path. Amazon affiliate searches are inside an optional disclosure.

## Important boundaries

Amazon affiliate links are not native inventory. They must not be added to `store_products` unless MecanoCars has a direct merchant/supplier agreement and the right to sell and fulfil those items.

The current store will show an empty state until approved merchants publish native products. No sample inventory, prices, stock, compatibility or reviews are fabricated.

The cart is a convenience UI only. Its local contents and displayed subtotal are not trusted for payment. A future checkout endpoint must reload product IDs, prices, seller ownership, stock and shipping from D1 on the server and create the order atomically.

## D1 migration

Before the new API can return products, apply the migration to the correct Cloudflare D1 database:

```sh
npx wrangler d1 migrations apply marketplace --remote
```

Check the target Cloudflare account and database binding before applying. Do not apply this migration to a different project or database.

## Payment provider prerequisites

No live payment provider is connected. Keep `MARKETPLACE_PAYMENTS_ENABLED` unset or set to `false`.

Before enabling checkout:
1. Confirm the legal marketplace model, merchant-of-record responsibilities, seller onboarding/KYC, tax/VAT, refunds, disputes and payout rules.
2. Open and verify the marketplace payment-provider account and obtain provider approval for the business model.
3. Implement server-side cart validation and transactional order creation.
4. Create provider checkout sessions from server-calculated amounts only.
5. Verify webhook signatures, deduplicate provider event IDs, and update paid/order state only from verified webhook events.
6. Test success, decline, cancellation, duplicate webhook, refund and out-of-stock cases in sandbox.
7. Only then enable the live payment environment flag and production credentials as Cloudflare secrets.

Never store card numbers, CVCs, or raw payment credentials in D1 or browser storage.
