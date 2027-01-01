(() => {
  const PAGE_SIZE = 24;
  const DATA_URL = "catalogue/products.json";
  const categories = ["OBD2 Diagnostics", "Mechanic Tools", "Spare Parts", "Car Accessories"];
  const state = { entries: [], page: 1, productDetails: new Map(), apiMessage: "" };
  const grid = document.getElementById("catalogueGrid");
  const search = document.getElementById("catalogueSearch");
  const category = document.getElementById("catalogueCategory");
  const type = document.getElementById("catalogueType");
  const reset = document.getElementById("catalogueReset");
  const pagination = document.getElementById("cataloguePagination");

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);

  const amazonLink = entry => {
    try {
      const url = new URL(entry.affiliate_url);
      if (url.protocol !== "https:" || url.hostname !== "www.amazon.nl" || url.searchParams.get("tag") !== "mecanocarseu-21") return "";
      return url.href;
    } catch { return ""; }
  };

  function productCard(entry) {
    const detail = state.productDetails.get(entry.asin);
    const link = amazonLink(entry);
    const title = detail?.title || entry.title;
    const brand = detail?.brand || entry.brand_or_topic;
    const photo = detail?.image
      ? `<img src="${escapeHtml(detail.image)}" alt="${escapeHtml(title)}" loading="lazy">`
      : `<div class="catalogue-photo-placeholder"><span aria-hidden="true">▧</span><small>Official Amazon image pending API approval and connection</small></div>`;
    const features = Array.isArray(detail?.features) ? detail.features.slice(0, 3) : [];
    const price = detail?.price ? `<div>Amazon price: ${escapeHtml(detail.price)} <small>(as of ${escapeHtml(detail.fetchedAt || "retrieval time")})</small></div>` : "<div>Price: check current Amazon listing</div>";
    const availability = detail?.availability ? `<div>Availability: ${escapeHtml(detail.availability)} <small>(as of ${escapeHtml(detail.fetchedAt || "retrieval time")})</small></div>` : "<div>Availability: not confirmed</div>";
    const featuresMarkup = features.length ? `<p class="catalogue-description">${features.map(escapeHtml).join(" • ")}</p>` : "";
    return `
      <article class="catalogue-card">
        <div class="catalogue-photo">${photo}</div>
        <div class="catalogue-card-body">
          <span class="catalogue-pill">ASIN candidate • not yet verified</span>
          <p class="catalogue-brand">${escapeHtml(brand)}</p>
          <h3>${escapeHtml(title)}</h3>
          ${featuresMarkup}
          <div class="catalogue-meta"><div>ASIN: ${escapeHtml(entry.asin)}</div><div>Category: ${escapeHtml(entry.category)}</div>${price}${availability}<div>Product identity from research shortlist; confirm on Amazon before relying on details.</div></div>
          <a class="catalogue-link" href="${escapeHtml(link)}" target="_blank" rel="sponsored noopener noreferrer">Check on Amazon.nl ↗</a>
        </div>
      </article>`;
  }

  function searchCard(entry) {
    const link = amazonLink(entry);
    return `
      <article class="catalogue-card">
        <div class="catalogue-photo"><div class="catalogue-photo-placeholder"><span aria-hidden="true">⌕</span><small>Live Amazon search results</small></div></div>
        <div class="catalogue-card-body">
          <span class="catalogue-pill">Amazon search • not an individual product</span>
          <p class="catalogue-brand">${escapeHtml(entry.brand_or_topic || entry.category)}</p>
          <h3>${escapeHtml(entry.title)}</h3>
          <p class="catalogue-description">Open the live Amazon.nl results to see current products, photos, prices, seller details and availability.</p>
          <div class="catalogue-meta"><div>Category: ${escapeHtml(entry.category)}</div><div>Search language: Dutch</div></div>
          <a class="catalogue-link" href="${escapeHtml(link)}" target="_blank" rel="sponsored noopener noreferrer">See Amazon results ↗</a>
        </div>
      </article>`;
  }

  function render() {
    const query = String(search.value || "").trim().toLocaleLowerCase();
    const cat = category.value;
    const kind = type.value;
    const filtered = state.entries.filter(entry => {
      const haystack = [entry.title, entry.brand_or_topic, entry.subcategory, entry.asin, entry.category].join(" ").toLocaleLowerCase();
      return (!query || haystack.includes(query)) &&
        (cat === "all" || entry.category === cat) &&
        (kind === "all" || entry.type === kind);
    });
    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);
    grid.innerHTML = visible.length
      ? visible.map(entry => entry.type === "product" ? productCard(entry) : searchCard(entry)).join("")
      : '<div class="catalogue-empty">No entries match this search. Try another word or category.</div>';

    document.getElementById("resultsHeading").textContent = cat === "all" ? "All catalogue entries" : cat;
    document.getElementById("resultsCount").textContent = `${filtered.length.toLocaleString()} matching entries • showing ${visible.length ? start + 1 : 0}–${start + visible.length}`;
    pagination.innerHTML = `
      <button type="button" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>Previous</button>
      <span>Page ${state.page} of ${pages}</span>
      <button type="button" data-page="next" ${state.page >= pages ? "disabled" : ""}>Next</button>`;
    pagination.querySelectorAll("button").forEach(button => button.addEventListener("click", () => {
      state.page += button.dataset.page === "next" ? 1 : -1;
      render();
      document.querySelector(".catalogue-results").scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  async function loadAmazonDetails(entries) {
    const asins = entries.filter(e => e.type === "product").map(e => e.asin).filter(Boolean);
    if (!asins.length) return;

    const status = document.getElementById("catalogueApiStatus");
    try {
      // One request is enough: the server returns a clear gated/configuration
      // response before any Amazon content is requested.
      const response = await fetch("/api/catalogue?asins=" + encodeURIComponent(asins.slice(0, 10).join(",")), {
        headers: { accept: "application/json" }
      });
      const data = await response.json();

      if (!response.ok) {
        state.apiMessage = data.message || "Official Amazon product details are not enabled yet.";
        if (status) status.textContent = state.apiMessage;
        return;
      }

      for (const item of data.items || []) {
        state.productDetails.set(item.asin, { ...item, fetchedAt: data.fetchedAt });
      }
      const notice = document.getElementById("amazonContentDisclaimer");
      if (notice && data.disclaimer) {
        notice.textContent = data.disclaimer + " Updated " + data.fetchedAt + ".";
      }
      if (status) status.textContent = "Official Amazon product details were updated from the approved API.";
      render();
    } catch {
      state.apiMessage = "Could not connect to the Amazon product-data service. Amazon search links remain available.";
      if (status) status.textContent = state.apiMessage;
    }
  }

  async function init() {
    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) throw new Error("Catalogue data could not be loaded.");
      const data = await response.json();
      state.entries = Array.isArray(data.entries) ? data.entries.filter(entry => amazonLink(entry)) : [];
      const counts = data.counts_by_category || {};
      document.getElementById("catalogueStats").textContent =
        `${state.entries.length.toLocaleString()} catalogue entries • ${data.counts_by_type?.product || 0} ASIN candidates • ${data.counts_by_type?.search || 0} live Amazon searches`;
      document.getElementById("catalogueNotice").querySelector("p").textContent =
        `Category totals: ${categories.map(name => name + " " + (counts[name] || 0)).join(" • ")}. ASIN entries are research candidates; search entries are query links, not individual product listings. Photos and live item details require approved Amazon Creators API access.`;
      render();
      loadAmazonDetails(state.entries);
    } catch (error) {
      grid.innerHTML = `<div class="catalogue-empty">${escapeHtml(error.message)} Check that catalogue/products.json is available in this deployment.</div>`;
      document.getElementById("catalogueStats").textContent = "Catalogue unavailable";
    }
  }

  search.addEventListener("input", () => { state.page = 1; render(); });
  category.addEventListener("change", () => { state.page = 1; render(); });
  type.addEventListener("change", () => { state.page = 1; render(); });
  reset.addEventListener("click", () => {
    search.value = "";
    category.value = "all";
    type.value = "all";
    state.page = 1;
    render();
    search.focus();
  });
  init();
})();
