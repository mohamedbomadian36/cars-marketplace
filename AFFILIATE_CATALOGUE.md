# MecanoCars visual affiliate catalogue

The product catalogue is at `products.html`. It uses swipeable product cards grouped into:

- OBD2 diagnostics
- Mechanic tools
- Spare parts
- Car accessories

## Add a product

Edit `affiliate-products.js` and add a product object to `window.MECANO_AFFILIATE_PRODUCTS`:

```js
{
  id: "unique-product-id",
  category: "diagnostics", // diagnostics | tools | parts | accessories
  title: "Exact product name and model",
  brand: "Brand",
  asin: "B0XXXXXXXXX", // must match the ASIN in productUrl
  image: "https://verified-image-url",
  imageAlt: "Product image description",
  productUrl: "https://www.amazon.nl/dp/ASIN?tag=mecanocarseu-21",
  price: "€199.99",
  priceVerifiedAt: "2027-01-01",
  availability: "In stock",
  availabilityVerifiedAt: "2027-01-01",
  rating: 4.2,
  reviewCount: 251,
  verified: true
}
```

Only set `verified: true` after checking the product page and image. If a price or availability has not been checked, omit that field and its verification date. Ratings and review counts must come from the live product page. Do not invent product images, prices, reviews, stock status, or compatibility.

The renderer intentionally hides unverified products. A product needs a title, real image URL, product URL, category, and `verified: true` before it appears.

## Fitment and disclosure

For vehicle-specific parts, show a fitment warning and require buyers to check the exact make, model, year, engine and OE/reference number.

Keep the Amazon affiliate disclosure visible on the catalogue page. The tracking ID currently used in supplied Amazon.nl affiliate URLs is `mecanocarseu-21`. Do not assume it tracks on other Amazon country stores; use the country-specific affiliate URL supplied and verified by the account owner.

## Automated checks

GitHub Actions runs `test-product-catalogue.mjs` against `affiliate-products.js`. It rejects duplicate IDs, unknown categories, missing titles/brands, unverified products, non-HTTPS URLs, non-Amazon.nl product links, missing or mismatched 10-character ASINs, and incorrect Amazon.nl tracking tags. If a price or availability is supplied, its verification date is required. Ratings must be between 0 and 5 and include a positive review count.

Keep research-only candidates in `product-research-candidates.json`. Never copy a candidate into the public product array until its Amazon.nl detail page, exact ASIN, real image and affiliate URL have been checked.
