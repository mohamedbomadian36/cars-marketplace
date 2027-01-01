(() => {
  const $ = id => document.getElementById(id);
  const CART_KEY = "mecanocars-native-cart-v1";
  const money = cents => new Intl.NumberFormat("en-NL", { style: "currency", currency: "EUR" }).format(Number(cents || 0) / 100);
  const readCart = () => { try { const value = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } };
  const writeCart = cart => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartCount(); };
  function updateCartCount() { const count = readCart().reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0); const node = $("cartCount"); if (node) node.textContent = String(count); }
  function add(product) {
    const cart = readCart(), existing = cart.find(item => item.productId === product.id);
    if (existing) existing.quantity = Math.min(50, existing.quantity + 1);
    else cart.push({ productId: product.id, quantity: 1 });
    writeCart(cart); $("storeStatus").textContent = "Added to your MecanoCars cart.";
  }
  function render(products) {
    const root = $("storeGrid"); root.replaceChildren();
    if (!products.length) { root.innerHTML = '<div class="empty" style="grid-column:1/-1"><strong>No matching native products.</strong>Try a different OE reference or vehicle detail. Compatibility data is supplied by sellers and is not independently verified.</div>'; return; }
    for (const product of products) {
      const card = document.createElement("article"); card.className = "store-product";
      if (product.images?.[0]) { const img = document.createElement("img"); img.src = product.images[0]; img.alt = product.title; img.loading = "lazy"; card.append(img); }
      else { const ph = document.createElement("div"); ph.className = "store-placeholder"; ph.textContent = "⚙"; card.append(ph); }
      const body = document.createElement("div"); body.className = "store-product-body";
      const title = document.createElement("h2"); title.textContent = product.title; body.append(title);
      const brand = document.createElement("p"); brand.textContent = [product.brand, product.sku && "SKU "+product.sku].filter(Boolean).join(" · "); body.append(brand);
      const price = document.createElement("div"); price.className = "store-price"; price.textContent = money(product.price_cents); body.append(price);
      const fit = document.createElement("p"); fit.className = "store-fitment"; fit.textContent = [product.make, product.model, product.year_from && product.year_to ? product.year_from+"–"+product.year_to : "", product.engine_code, product.oe_reference && "OE "+product.oe_reference].filter(Boolean).join(" · ") || "Vehicle compatibility not specified — verify before ordering."; body.append(fit);
      const notice = document.createElement("small"); notice.textContent = "Compatibility details supplied by seller; verify OE/part number before purchase."; body.append(notice);
      const button = document.createElement("button"); button.type = "button"; button.className = "btn"; button.textContent = "Add to cart"; button.addEventListener("click", () => add(product)); body.append(button);
      card.append(body); root.append(card);
    }
  }
  async function load() {
    $("storeStatus").textContent = "Searching native merchant products…";
    const params = new URLSearchParams({ q: $("storeSearch").value.trim(), category: $("storeCategory").value, vin: $("fitVin").value.trim(), make: $("fitMake").value.trim(), model: $("fitModel").value.trim(), year: $("fitYear").value.trim(), engineCode: $("fitEngine").value.trim(), oeReference: $("fitOe").value.trim(), limit: "60" });
    for (const [key, value] of [...params.entries()]) if (!value) params.delete(key);
    try {
      const response = await fetch("/api/store/products?"+params.toString(), { headers: { accept: "application/json" } });
      const data = await response.json(); if (!response.ok || !data.ok) throw Error(data.error || "Could not load products.");
      render(data.products || []);
      $("storeStatus").textContent = (data.products || []).length+" native products found. Seller-supplied compatibility is not independently verified.";
    } catch (error) { $("storeStatus").textContent = error.message; }
  }
  $("storeSearchButton").addEventListener("click", load);
  $("fitmentSearchButton").addEventListener("click", load);
  $("storeSearch").addEventListener("keydown", event => { if (event.key === "Enter") load(); });
  $("storeCategory").addEventListener("change", load);
  updateCartCount(); load();
})();
