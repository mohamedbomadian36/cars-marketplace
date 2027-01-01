# MecanoCars — Native Commerce & Checkout Plan

## Product decision

MecanoCars is the primary shopping and checkout experience. Buyers should be able to search, inspect product information, compare items, save favourites, manage a cart, place orders, and see order status without being redirected to a seller by default.

External seller checkout is an explicit fallback/choice only when an item cannot legally or technically be sold through MecanoCars.

Do not show a live payment button or claim an order is paid until a payment provider confirms it server-side.

## Important distinction: affiliate catalogue vs. native inventory

The current Amazon.nl catalogue is an affiliate catalogue. Its affiliate URLs send buyers to Amazon and do not give MecanoCars authority to take payment for Amazon inventory, create Amazon orders on the buyer's behalf, or represent Amazon as a native MecanoCars seller.

Therefore:
- Keep Amazon affiliate links as an optional external purchase route, with clear affiliate disclosure.
- Do not put Amazon affiliate products into a MecanoCars native cart as if MecanoCars were the seller.
- Native checkout for equivalent products requires a direct supplier/merchant agreement, real stock/price/fulfilment feeds, and permission to resell or act as merchant of record.
- When those prerequisites exist, create first-party product offers owned by the contracted merchant and route those through the internal cart.

## Native marketplace payment architecture

Recommended provider to evaluate first: Stripe Connect for marketplace payments. It supports seller onboarding and verification, payment collection, platform fees, transfers/payouts, refunds and disputes. This is a provider evaluation, not an assertion that the MecanoCars account is approved or connected.

Official overview: https://stripe.com/en-nl/connect/marketplaces
Official features: https://stripe.com/en-nl/connect/features

Before going live:
1. Confirm the legal business/entity operating MecanoCars, country, business model and Stripe Connect platform eligibility.
2. Create and verify the platform's Stripe account.
3. Choose the correct Connect charge model with Stripe for the exact flow (single seller vs multi-seller cart; direct/destination/separate charges and transfers).
4. Onboard every seller who receives payouts through provider-hosted or embedded KYC flows. Never collect or store seller identity documents or bank credentials directly in MecanoCars unless specifically required and legally designed.
5. Confirm VAT, consumer rights, cancellation/returns, seller terms, platform role, chargeback responsibility, escrow/holding rules and marketplace regulations with qualified advisers/provider before taking money.
6. Add secrets only in Cloudflare Pages encrypted environment variables. Never commit API keys.
7. Implement verified webhook handling, idempotency, signed events, order/payment reconciliation, refunds and disputes before production.
8. Test in provider test mode end-to-end before enabling live mode.

## Buyer experience to build

- Product detail page inside MecanoCars with seller, condition, availability, delivery/collection terms, compatibility and source/provenance.
- Internal comparison and favourites.
- Internal cart and checkout, with shipping/tax totals calculated server-side from verified seller and delivery data.
- Order confirmation and order history inside the buyer account.
- Seller dashboard for orders, fulfilment, cancellations, refunds and payout status.
- External purchase option shown only for affiliate-only items or when the buyer deliberately chooses the external seller route.

## Data and API design (planned; not yet implemented)

Suggested tables:
- products: canonical product identity, category, brand, part/OE numbers and technical attributes.
- offers: seller_id, product_id, condition, price_minor, currency, stock_state, fulfilment terms, status, updated_at.
- carts and cart_items: buyer-owned cart and selected offer/quantity.
- orders and order_items: immutable purchase snapshot, buyer, seller, address/collection choice, tax/fee totals, order status.
- payments: provider, provider_payment_id, amount_minor, currency, status, idempotency_key, timestamps.
- refunds and disputes: provider IDs, amounts, status and audit timestamps.
- seller_payment_accounts: provider connected-account ID and capability/status flags only; no bank details or KYC documents.

All monetary values are integer minor units (e.g. cents), never floating-point. Price, tax, shipping, seller and currency must be revalidated server-side at checkout. Never trust totals supplied by the browser.

## Status and safety rules

- A browser redirect or success page is not proof of payment.
- Only a verified provider webhook or authenticated provider API confirmation can mark payment as paid.
- Use idempotency keys to prevent duplicate orders/charges.
- Do not capture or pay out funds to sellers who have not completed provider onboarding and required verification.
- Do not describe deposits, escrow or delayed payouts as supported until the provider and legal model explicitly permit them.
- No fake stock, prices, compatibility claims, reviews, or vehicle condition checks.
- Keep the existing free car-listing flow separate from commerce until the seller-payment model is approved.

## Current implementation status

This document records the approved product direction only. No payment provider is connected, no live credentials are configured, no native checkout is live, and the existing Amazon affiliate catalogue remains an external affiliate route. The next implementation phase is provider/account eligibility confirmation and the order/cart schema, followed by sandbox checkout and webhook tests.
