/* Add only products whose Amazon page, image, price and availability have been checked.
   Keep unverified products out of the public catalogue.
   Example:
   {
     id: "launch-crp123x-v3",
     category: "diagnostics",
     title: "LAUNCH CRP123X V3.0 OBD2 Scanner",
     image: "https://...verified-image-url...",
     productUrl: "https://www.amazon.nl/dp/ASIN?tag=mecanocarseu-21",
     price: "€199.99",
     priceVerifiedAt: "2027-01-01",
     availability: "In stock",
     rating: 4.2,
     reviewCount: 251,
     verified: true
   }
*/
window.MECANO_AFFILIATE_PRODUCTS = [];
