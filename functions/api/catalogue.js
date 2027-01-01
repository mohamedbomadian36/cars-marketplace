// Amazon Creators API proxy for the Amazon.nl catalogue.
// Secrets are configured in Cloudflare Pages; never expose them to the browser.
let cachedToken = null;
let tokenExpiresAt = 0;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }
});

async function accessToken(env) {
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;

  const response = await fetch("https://api.amazon.co.uk/auth/o2/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.AMAZON_CREATORS_CLIENT_ID,
      client_secret: env.AMAZON_CREATORS_CLIENT_SECRET,
      scope: "creatorsapi::default"
    })
  });

  if (!response.ok) throw new Error("Amazon Creators API authentication failed (" + response.status + ").");
  const token = await response.json();
  if (!token.access_token || !Number.isFinite(token.expires_in)) {
    throw new Error("Amazon returned an invalid access token response.");
  }

  cachedToken = token.access_token;
  tokenExpiresAt = Date.now() + Math.max(60, token.expires_in - 60) * 1000;
  return cachedToken;
}

export async function onRequestGet({ request, env }) {
  // Amazon's current Associates IP License requires prior written approval
  // before Program Content is used on a site designed for mobile devices.
  if (env.AMAZON_CREATORS_MOBILE_APPROVED !== "true") {
    return json({
      ok: false,
      code: "mobile_approval_required",
      message: "Amazon written approval for mobile-site display is required before product images or other Program Content can be shown."
    }, 403);
  }

  if (!env.AMAZON_CREATORS_CLIENT_ID || !env.AMAZON_CREATORS_CLIENT_SECRET || !env.AMAZON_PARTNER_TAG) {
    return json({
      ok: false,
      code: "creators_api_not_configured",
      message: "Amazon Creators API credentials and the Amazon.nl partner tag are not configured."
    }, 503);
  }

  const url = new URL(request.url);
  const asins = [...new Set((url.searchParams.get("asins") || "")
    .split(",")
    .map(value => value.trim().toUpperCase())
    .filter(Boolean))];

  if (!asins.length || asins.length > 10 || asins.some(asin => !/^[A-Z0-9]{10}$/.test(asin))) {
    return json({ ok: false, code: "invalid_asins", message: "Provide between 1 and 10 valid ASINs." }, 400);
  }

  try {
    const token = await accessToken(env);
    const response = await fetch("https://creatorsapi.amazon/catalog/v1/getItems", {
      method: "POST",
      headers: {
        "authorization": "Bearer " + token,
        "content-type": "application/json",
        "x-marketplace": "www.amazon.nl"
      },
      body: JSON.stringify({
        itemIds: asins,
        itemIdType: "ASIN",
        marketplace: "www.amazon.nl",
        partnerTag: env.AMAZON_PARTNER_TAG,
        resources: [
          "images.primary.large",
          "itemInfo.title",
          "itemInfo.byLineInfo",
          "itemInfo.features",
          "itemInfo.productInfo",
          "itemInfo.technicalInfo",
          "offersV2.listings.price",
          "offersV2.listings.availability"
        ]
      })
    });

    if (!response.ok) {
      return json({ ok: false, code: "amazon_api_error", message: "Amazon Creators API returned HTTP " + response.status + "." }, 502);
    }

    const payload = await response.json();
    const items = (payload.itemsResult?.items || []).map(item => {
      const offer = item.offersV2?.listings?.[0] || {};
      const image = item.images?.primary?.large?.url || null;
      const title = item.itemInfo?.title?.displayValue || null;
      const brand = item.itemInfo?.byLineInfo?.brand?.displayValue || null;
      const features = item.itemInfo?.features?.displayValues || [];
      const technical = item.itemInfo?.technicalInfo?.displayValues || [];
      const productInfo = item.itemInfo?.productInfo || {};
      const detailPageURL = item.detailPageURL || ("https://www.amazon.nl/dp/" + item.asin + "?tag=" + encodeURIComponent(env.AMAZON_PARTNER_TAG));

      return {
        asin: item.asin,
        title,
        brand,
        image,
        detailPageURL,
        features: Array.isArray(features) ? features.slice(0, 6) : [],
        technicalInfo: Array.isArray(technical) ? technical.slice(0, 6) : [],
        productInfo,
        price: offer.price?.money?.displayAmount || null,
        availability: offer.availability?.message || offer.availability?.type || null
      };
    });

    return json({
      ok: true,
      marketplace: "www.amazon.nl",
      fetchedAt: new Date().toISOString(),
      disclaimer: "CERTAIN CONTENT THAT APPEARS ON THIS SITE COMES FROM AMAZON. THIS CONTENT IS PROVIDED ‘AS IS’ AND IS SUBJECT TO CHANGE OR REMOVAL AT ANY TIME. Product prices and availability are accurate as of the date/time indicated and are subject to change.",
      items
    });
  } catch (error) {
    return json({
      ok: false,
      code: "catalogue_fetch_failed",
      message: error instanceof Error ? error.message : "Could not load Amazon catalogue data."
    }, 502);
  }
}
