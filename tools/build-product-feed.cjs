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
const site = 'https://www.ehiv3.de/';
const group = { id: 'EHIVE-ONE', name: 'eHive One' };
const extraImages = [
  'img/ehive-one-v133-front.webp',
  'products/ehive-one-v133-klemmen.webp',
  'products/ehive-one-v133-draufsicht.webp',
  'products/ehive-one-v133-seitenansicht.webp',
  'img/kundeninstallation-ehive-one.webp'
];
function variantInfo(variant) {
  const versions = {
    'ehive-one-no-license': {
      option: 'Ohne evcc-Lizenz',
      intro: 'Diese Variante enthält keinen evcc-Sponsortoken. Sie eignet sich für Geräte und Funktionen ohne Sponsoring-Pflicht oder für Nutzer mit einem passenden eigenen Token.'
    },
    'ehive-one-with-license': {
      option: 'Mit evcc-Lizenz',
      intro: 'Der evcc-Sponsortoken ist enthalten. Damit lassen sich auch unterstützte Geräte und Funktionen nutzen, die evcc-Sponsoring erfordern.'
    }
  };
  const version = versions[variant.id];
  if (!version) throw new Error(`Unknown eHive One variant: ${variant.id}`);
  const option = version.option;
  const label = option[0].toLowerCase() + option.slice(1);
  return {
    option,
    title: `eHive One ${label} – evcc Hardware für die Hutschiene, PoE und RS485`,
    description: `eHive One ${label} für die Hutschiene. ${version.intro} Mit SmartHub und evcc steuerst du das PV-Überschussladen an einer kompatiblen Wallbox und bindest Wechselrichter, Stromzähler und Batteriespeicher im lokalen Netzwerk ein. Der Hutschienen-PC hat Ethernet, RS485, einen Digitaleingang und USB-C. Die Stromversorgung erfolgt über PoE oder 12–30 V DC. Das Netzteil ist separat erhältlich.`
  };
}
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
    const { option, title, description } = variantInfo(variant);
    const fields = {
      id: variant.id,
      item_group_id: group.id,
      item_group_title: group.name,
      title, description,
      link: `${site}shop.html?variant=${variant.id}`,
      image_link: site + product.image,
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
    const attributes = Object.entries(fields).map(([k,v]) =>
      ['title','description'].includes(k) ? structuredText(k,v) : tag(k,v));
    attributes.push(
      '      <g:variant_option>',
      '  ' + tag('name', 'evcc-Lizenz'),
      '  ' + tag('value', option),
      '      </g:variant_option>',
      ...extraImages.map(file => tag('additional_image_link', site + file))
    );
    return `    <item>\n${attributes.join('\n')}\n${shipping}\n    </item>`;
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
module.exports = { buildFeed, readCatalog, group, extraImages, variantInfo };
