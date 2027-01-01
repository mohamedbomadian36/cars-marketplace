const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
});

// Deliberately fail closed until a marketplace payment provider is approved,
// configured and its webhook verification is implemented and tested.
export async function onRequestPost({ env }) {
  if (env.MARKETPLACE_PAYMENTS_ENABLED !== "true" || !env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    return json({
      ok: false,
      code: "payments_not_configured",
      message: "Secure in-site payments are being prepared. No payment was taken. Please try again later."
    }, 503);
  }
  return json({
    ok: false,
    code: "checkout_not_implemented",
    message: "Payment provider credentials are present, but checkout is not enabled until server-side order validation and webhook verification pass review."
  }, 503);
}
