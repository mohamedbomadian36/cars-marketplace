(() => {
  const categories = [
    { id: "diagnostics", title: "OBD2 diagnostics", subtitle: "Scanners, code readers and diagnostic tools", icon: "⌁" },
    { id: "tools", title: "Mechanic tools", subtitle: "Workshop essentials and specialist tools", icon: "⚒" },
    { id: "parts", title: "Spare parts", subtitle: "Replacement parts — always verify exact fitment", icon: "⚙" },
    { id: "accessories", title: "Car accessories", subtitle: "Useful accessories for everyday driving", icon: "◇" }
  ];

  const safeHttpsUrl = value => {
    try {
      const url = new URL(String(value || ""));
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  };

  const products = Array.isArray(window.MECANO_AFFILIATE_PRODUCTS)
    ? window.MECANO_AFFILIATE_PRODUCTS.filter(p =>
        p && p.verified === true &&
        categories.some(category => category.id === p.category) &&
        String(p.title || "").trim() &&
        safeHttpsUrl(p.image) &&
        safeHttpsUrl(p.productUrl)
      ).map(p => ({ ...p, image: safeHttpsUrl(p.image), productUrl: safeHttpsUrl(p.productUrl) }))
    : [];

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);

  const money = value => escapeHtml(value);
  const ratingMarkup = p => {
    if (typeof p.rating !== "number" || !Number.isFinite(p.rating)) return "";
    const rating = Math.max(0, Math.min(5, p.rating));
    const count = Number.isInteger(p.reviewCount) && p.reviewCount > 0
      ? `<span class="product-reviews">(${p.reviewCount.toLocaleString()})</span>`
      : "";
    const roundedStars = Math.round(rating);
    const stars = "★".repeat(roundedStars) + "☆".repeat(5 - roundedStars);
    return `<div class="product-rating" aria-label="Rated ${rating.toFixed(1)} out of 5"><span class="stars" aria-hidden="true">${stars}</span><strong>${rating.toFixed(1)}</strong>${count}</div>`;
  };

  function productCard(p) {
    const price = p.price && p.priceVerifiedAt
      ? `<div class="product-price">${money(p.price)}</div><p class="product-price-date">Price checked: ${escapeHtml(p.priceVerifiedAt)}</p>`
      : `<p class="product-price-date">See Amazon for today's price</p>`;
    const stock = p.availabilityVerifiedAt && p.availability
      ? `<span class="product-stock">${escapeHtml(p.availability)}</span>`
      : "";
    return `
      <article class="product-card">
        <a class="product-image-link" href="${escapeHtml(p.productUrl)}" target="_blank" rel="sponsored noopener noreferrer" aria-label="View ${escapeHtml(p.title)} on Amazon">
          <img class="product-image" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.imageAlt || p.title)}" loading="lazy" referrerpolicy="no-referrer">
        </a>
        <div class="product-card-body">
          <p class="product-brand">${escapeHtml(p.brand || "Automotive")}</p>
          <h3><a href="${escapeHtml(p.productUrl)}" target="_blank" rel="sponsored noopener noreferrer">${escapeHtml(p.title)}</a></h3>
          ${ratingMarkup(p)}
          ${price}
          ${stock}
          <a class="product-buy" href="${escapeHtml(p.productUrl)}" target="_blank" rel="sponsored noopener noreferrer">View on Amazon <span aria-hidden="true">↗</span></a>
        </div>
      </article>`;
  }

  const root = document.getElementById("productCatalogue");
  const count = document.getElementById("productCount");
  if (!root) return;

  root.innerHTML = categories.map(category => {
    const items = products.filter(p => p.category === category.id);
    return `
      <section class="product-category" aria-labelledby="heading-${category.id}">
        <div class="product-category-head">
          <div class="product-category-icon" aria-hidden="true">${category.icon}</div>
          <div class="product-category-copy">
            <h2 id="heading-${category.id}">${category.title}</h2>
            <p>${category.subtitle}</p>
          </div>
          <span class="product-category-count">${items.length} verified ${items.length === 1 ? "product" : "products"}</span>
        </div>
        <div class="product-rail-wrap">
          ${items.length
            ? `<div class="product-rail" aria-label="${category.title} products">${items.map(productCard).join("")}</div>`
            : `<div class="product-empty"><span class="product-empty-icon" aria-hidden="true">${category.icon}</span><div><strong>Products are being verified</strong><p>Real product cards will appear here after the product link, image and details are checked.</p></div></div>`}
        </div>
      </section>`;
  }).join("");

  if (count) count.textContent = `${products.length} verified products available`;
})();
