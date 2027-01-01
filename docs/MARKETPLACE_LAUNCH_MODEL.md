# MecanoCars — zero-commission marketplace launch model

## Product direction

MecanoCars launches as a customer-first marketplace. The initial objective is adoption, trustworthy listings, repeat use and seller participation—not platform profit.

### Launch pricing policy
- Platform commission: 0% during the launch phase.
- No mandatory seller subscription.
- No paid placement required to publish.
- Show the customer the complete price before payment, including shipping and any legally required taxes/fees.
- Revisit monetisation only after the marketplace has meaningful usage and the decision is communicated transparently. Never introduce retroactive fees.

## Customer journey: keep the purchase on MecanoCars

1. Search and filter genuine products by category, make, model, year, engine code, OE reference and verified VIN decode when a real data provider is connected.
2. Product pages show seller identity/status, real photos, stock, price, shipping estimate, returns terms and fitment confidence.
3. Add products to a persistent cart and complete checkout on MecanoCars.
4. Create an order with immutable item/price snapshots and a unique idempotency key.
5. Collect payment through an approved marketplace payment provider. Do not collect or store card numbers/CVC in MecanoCars.
6. Send the seller a fulfilment request with only the order details and shipping information needed to dispatch.
7. Seller enters/creates shipment and tracking number; customer sees order status and tracking inside their MecanoCars account and receives notifications.
8. Handle cancellation, refunds, returns and disputes with an auditable order timeline.

External affiliate links must not be used as the primary checkout path. A product can be sold natively only when the seller has authority to sell it and the marketplace has the required seller and product information. Do not pretend an affiliate product is an in-site product.

## Payment and seller payout automation

Use a regulated marketplace payment provider (evaluate Stripe Connect or another provider available in the seller's country). The provider—not an AI model—must execute regulated payment collection and seller payouts.

Required workflow:
- Seller onboarding and identity/business verification (KYC/KYB) are completed with the provider.
- Server creates the payment session from database prices and stock; never trust cart prices sent by the browser.
- Payment provider webhook signatures are verified before changing payment/order state.
- Webhook event IDs are stored uniquely and processed idempotently.
- On confirmed payment, reserve/decrement stock transactionally and create a seller fulfilment task.
- Payout timing follows provider rules, verification, refunds and dispute/chargeback status. Never promise instant payout or hold customer funds in an unlicensed MecanoCars wallet.
- Refunds and cancellations update provider state and order ledger consistently.
- Keep an auditable ledger of payment, refund, provider fees and seller payout references; do not store card data.

## Shipping and delivery

- At checkout collect recipient name, delivery address, country, postal code, phone (where carrier requires it), and delivery instructions.
- Minimise access: seller sees only the shipping details required to fulfil that seller's items, not unrelated customer profile or payment details.
- Integrate carrier APIs only after selecting supported carriers and confirming credentials, service countries, rates and label terms.
- Where carrier API is unavailable, seller can manually enter carrier, tracking number and dispatch date.
- Customer receives shipment status and tracking link in the order page and notifications.
- Calculate shipping before payment, including multi-seller baskets. Do not show a made-up delivery price or ETA.
- Define lost parcel, damaged parcel, return and delivery dispute processes before live launch.

## AI assistant responsibilities

AI may:
- Help customers search and compare products using structured attributes.
- Explain fitment data, while clearly distinguishing verified provider data from seller-supplied/unverified compatibility.
- Flag incomplete listings, duplicate-looking products, suspicious price/stock changes and missing shipping data for human review.
- Draft seller fulfilment messages and customer support replies.
- Summarise order status and carrier tracking events from trusted APIs.

AI must not:
- Invent VIN decoding, fitment, availability, shipping rates, delivery dates or tracking events.
- Approve sellers, override KYC, decide disputes/refunds autonomously, or make irreversible financial transfers.
- receive or store card credentials, provider secrets or admin tokens.
- send customer personal data to an AI service unless necessary, disclosed, protected and legally reviewed.

## Phased delivery

### Phase 1 — adoption and trust (no platform commission)
- Public catalogue, real seller onboarding, moderated listings, native cart and account order history.
- 0% commission launch policy and clear seller/customer terms.
- Shipping method and cost shown before checkout.
- Checkout remains disabled until provider and legal prerequisites pass.

### Phase 2 — controlled sandbox
- Select provider and countries/currencies.
- Implement seller onboarding, server-side order creation, sandbox payment, verified webhooks, idempotency, stock reservation, refund and payout test flows.
- Implement shipping-provider sandbox or manual tracking workflow.
- Security, privacy, tax, consumer-rights and operational review.

### Phase 3 — limited live pilot
- Enable only verified sellers, supported countries and products with clear fulfilment/returns policies.
- Monitor payment failures, fulfilment time, disputes, refunds and customer support.
- Keep launch commission at 0% as a product policy; disclose any unavoidable payment or shipping charges separately.

### Phase 4 — scale
- Expand carriers, product categories, languages and seller tools based on actual demand.
- Consider sustainable revenue options only after adoption, with transparent user communication and no surprise fees.

## Launch blockers / acceptance criteria

Do not enable live checkout until all are true:
- Marketplace legal model, seller terms, consumer cancellation/return rights, VAT/tax responsibilities, privacy policy and data retention are reviewed for each launch country.
- Payment provider has approved the marketplace and seller/payout model.
- Seller KYC/KYB, payout eligibility and refund/dispute responsibilities are implemented.
- Server-side order pricing, inventory reservation, verified webhooks and idempotency pass tests.
- Shipping charges, fulfilment workflow, tracking and failed-delivery/return handling are operational.
- No card data or secrets are stored in browser storage, logs or D1.
- Support and incident-response process is ready.

## Current implementation boundary

The current native store, cart, seller product moderation and seller inventory are foundations only. The checkout endpoint deliberately fails closed. The existing migration and APIs must be reconciled with the latest main-branch migration sequence before applying D1 migrations. No live payments, seller payouts, shipping labels or carrier integrations are currently claimed as implemented.
