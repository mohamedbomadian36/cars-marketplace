# MecanoCars — zero-commission marketplace launch model

## Product direction

MecanoCars launches as a customer-first marketplace. The initial objective is adoption, trustworthy listings, repeat use and seller participation—not platform profit.

### Launch pricing policy
- Platform commission: 0% during the launch phase.
- No mandatory seller subscription.
- No paid placement required to publish.
- Show the customer the complete price before payment, including shipping and any legally required taxes/fees.
- Revisit monetisation only after the marketplace has meaningful usage and the decision is communicated transparently. Never introduce retroactive fees.

## The full automotive marketplace scope

MecanoCars is not only a spare-parts shop. It is a broad automotive marketplace with dedicated, searchable categories:

### Vehicles
- New and used passenger cars.
- Vans and light commercial vehicles.
- Pickups, 4x4s and SUVs.
- Motorcycles and scooters, if enabled as a separate vehicle type.
- Electric and hybrid vehicles.
- Classic, project and damaged vehicles, clearly labelled with condition and legal status.
- Vehicle listings include make, model, trim, year, VIN where appropriate, mileage, fuel, transmission, engine, emissions class, condition, ownership/document status, location, seller and genuine photos.

### Parts and mechanical components
- Engine, cylinder head, block, pistons, crankshaft, timing components and gaskets.
- Turbochargers, injectors, fuel pumps, filters and intake/exhaust components.
- Gearboxes, clutches, driveshafts, differentials and drivetrain parts.
- Brakes, steering, suspension, bearings, hubs and axles.
- Cooling, radiators, water pumps, thermostats and hoses.
- Electrical and electronic components: ECUs, sensors, modules, alternators, starters, wiring harnesses, switches and relays.
- Body panels, doors, bumpers, mirrors, lights, glass and trim.
- Interior parts, seats, dashboards, controls and safety components.
- Used, refurbished, remanufactured and new parts, each with a clear condition label and warranty/returns terms.

### Wheels, tyres and consumables
- Tyres, rims, alloy wheels, wheel bolts and TPMS.
- Batteries, oils, fluids, coolants, additives and filters.
- Belts, bulbs, wipers, spark plugs and service kits.
- Clearly display dimensions, specifications, brand, condition and compatibility.

### Tools, diagnostics and workshop equipment
- OBD2 scanners, professional diagnostic devices and licensed software/hardware where resale is authorised.
- Coding/programming equipment, battery testers and chargers.
- Hand tools, power tools, lifts, jacks, compressors and workshop machines.
- Garage consumables, PPE and workshop storage.
- No counterfeit, stolen, unsafe or unlawfully restricted products.

### Accessories and upgrades
- Infotainment, navigation, cameras, sensors and audio.
- Roof racks, tow bars, mats, seat covers and cargo accessories.
- Lighting, styling, performance and off-road accessories.
- Clearly identify road-legal status, certification and vehicle compatibility.

### Automotive services
- Garage repairs, maintenance, diagnostics, tyres, bodywork, detailing and inspections.
- Service listings can support appointment requests/bookings and payment through the platform when the provider and service terms are verified.
- Show provider location, availability, scope, price basis, cancellation policy and customer reviews. Do not invent availability or fixed prices for quote-based work.

## Product and vehicle data quality

- Search by category, make, model, year, engine code, OE/OEM reference, part number, dimensions and verified VIN decode when a real data provider is connected.
- Use exact vehicle generation/variant and engine code where available; do not treat a make/model text match as proof of fitment.
- Distinguish verified catalogue/provider fitment from seller-supplied compatibility and buyer-confirmed fitment.
- For used parts, capture donor vehicle details where legally and practically available, condition, tested status, defects and warranty.
- For vehicle listings, never publish a fabricated history, mileage, inspection, ownership or damage claim.
- Keep a clear distinction between new, used, refurbished, remanufactured and for-parts/not-roadworthy condition.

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
