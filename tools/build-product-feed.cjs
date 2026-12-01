const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function readCatalog() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'config.js'), 'utf8'), context);
  return context.window.EHIVE_SHOP_CONFIG.catalog;
}
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function buildFeed(catalog = readCatalog()) {
  const product = catalog.products.find(p => p.id === 'ehive-one');
  const tag = (key, value) => `      <g:${key}>${escape(value)}</g:${key}>`;
  // These product texts were composed with generative AI. Declare their source
  // using Google's structured attributes, without changing the displayed text.
  const structuredText = (key, value) => [
    `      <g:structured_${key}>`,
    '        <g:digital_source_type>trained_algorithmic_media</g:digital_source_type>',
    `        <g:content>${escape(value)}</g:content>`,
    `      </g:structured_${key}>`
  ].join('\n');
  const items = product.variants.map(variant => {
    if (!Number.isFinite(variant.price) || variant.price <= 0) throw new Error(`Missing price: ${variant.id}`);
    const licensed = variant.id === 'ehive-one-with-license';
    const fields = {
      id: variant.id,
      title: `eHive One – evcc Hardware für die Hutschiene ${licensed ? 'mit evcc-Lizenz' : 'ohne evcc-Lizenz'}`,
      description: `Kompakte Hardwareplattform für lokales Energiemanagement auf der Hutschiene. Ethernet, RS485, Digitaleingang und USB-C; Versorgung über 12–30 V DC oder PoE. ${licensed ? 'Variante mit evcc-Lizenz.' : 'Variante ohne mitgekauften evcc-Sponsortoken.'} Kompatible Wallbox, Zähler und weitere Geräte werden passend zur Anlage eingerichtet.`,
      link: `https://www.ehiv3.de/shop.html?variant=${variant.id}`,
      image_link: 'https://www.ehiv3.de/products/ehive-one.png',
      availability: product.soldOut || variant.soldOut ? 'out_of_stock' : 'in_stock',
      price: `${variant.price.toFixed(2)} EUR`,
      condition: 'new', brand: 'eHive', mpn: variant.mpn,
      product_type: 'Elektronik > Energiemanagement > Hutschienen-Computer'
    };
    if (!variant.mpn) throw new Error(`Missing manufacturer article number: ${variant.id}`);
    // Manufacturer-assigned MPNs; no GTIN is assigned to these products.
    const shipping = [
      '      <g:shipping>',
      '        <g:country>DE</g:country>',
      '        <g:service>DPD Standard</g:service>',
      '        <g:price>6.90 EUR</g:price>',
      '        <g:min_handling_time>4</g:min_handling_time>',
      '        <g:max_handling_time>12</g:max_handling_time>',
      '        <g:min_transit_time>1</g:min_transit_time>',
      '        <g:max_transit_time>2</g:max_transit_time>',
      '      </g:shipping>'
    ].join('\n');
    return `    <item>\n${Object.entries(fields).map(([k,v]) => ['title','description'].includes(k) ? structuredText(k,v) : tag(k,v)).join('\n')}\n${shipping}\n    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>eHive Produkte</title>\n    <link>https://www.ehiv3.de/shop.html</link>\n    <description>eHive One – Produktdaten für Google Merchant Center</description>\n${items.join('\n')}\n  </channel>\n</rss>\n`;
}
if (require.main === module) {
  const output = path.join(root, 'google-products.xml');
  const feed = buildFeed();
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(output, 'utf8') !== feed) throw new Error('Feed outdated: run node tools/build-product-feed.cjs');
  } else fs.writeFileSync(output, feed);
}
module.exports = { buildFeed, readCatalog };
