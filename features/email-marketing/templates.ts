// Starter templates (same set as Zambiel). English starting copy; managers translate it per language in the editor.
export const starterTemplateKeys = ["blank", "announcement", "promotion", "newArrivals", "seasonalSale", "backInStock", "newsletter", "thankYou"] as const;
export type StarterTemplateKey = (typeof starterTemplateKeys)[number];

const escapeHtml = (value: string) =>
  value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!);

export function starterTemplate(key: StarterTemplateKey, tenantName: string, shopUrl: string) {
  const name = escapeHtml(tenantName);
  const link = (label: string) => (shopUrl ? `<p><a href="${escapeHtml(shopUrl)}">${label}</a></p>` : "");
  const sign = `<p>Kind regards,<br>Your ${name} team</p>`;
  return {
    blank: { subject: "", body: "<p>Dear {{name}},</p><p></p>" },
    announcement: { subject: `News from ${tenantName}`, body: `<h1>Something new at ${name}</h1><p>Dear {{name}},</p><p>Write your announcement here.</p>${sign}` },
    promotion: { subject: "A special offer for you, {{first_name}}", body: `<h1>This week only</h1><p>Dear {{name}},</p><p>Describe the offer, its conditions, and when it ends.</p><h2>Featured products</h2><ul><li>Product one</li><li>Product two</li></ul>${link("Shop now")}` },
    newArrivals: { subject: `Just arrived at ${tenantName}`, body: `<h1>New in store</h1><p>Dear {{name}},</p><p>Introduce the new products and what makes them worth a look.</p><ul><li>New product one</li><li>New product two</li></ul>${link("Discover the new arrivals")}${sign}` },
    seasonalSale: { subject: "Our seasonal sale has started, {{first_name}}", body: `<h1>Seasonal sale</h1><p>Dear {{name}},</p><p>Describe the sale: products included, the discount, and the exact dates.</p><h2>Highlights</h2><ul><li>Highlight one</li><li>Highlight two</li></ul>${link("Shop the sale")}<p>Conditions: add the terms of the offer here.</p>` },
    backInStock: { subject: `Back in stock at ${tenantName}`, body: `<h1>It's back</h1><p>Dear {{name}},</p><p>Popular products are available again. Name them here and mention if quantities are limited.</p><ul><li>Product one</li><li>Product two</li></ul>${link("Order now")}` },
    newsletter: { subject: `${tenantName} news for you, {{first_name}}`, body: `<h1>${name} newsletter</h1><p>Dear {{name}},</p><p>A short introduction to this edition.</p><h2>What's new</h2><p>Share news, new products, or useful tips.</p><h2>Recommended for you</h2><ul><li>Recommendation one</li><li>Recommendation two</li></ul>${link("Visit us")}${sign}` },
    thankYou: { subject: "Thank you, {{first_name}}", body: `<h1>Thank you</h1><p>Dear {{name}},</p><p>Thank your customers for their trust and support.</p>${link(`Visit ${name}`)}<p>Warm regards,<br>Your ${name} team</p>` },
  }[key];
}
