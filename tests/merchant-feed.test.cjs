const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildFeed, readCatalog, variantInfo } = require('../tools/build-product-feed.cjs');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const data = name => JSON.parse(read(name).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const productGroup = () => data('ehive-one.html')['@graph'].find(n => n['@type'] === 'ProductGroup');

test('Published feed matches catalog prices, availability and assigned identifiers', () => {
  const feed = buildFeed();
  assert.equal(read('google-products.xml'), feed);
  const variants = readCatalog().products.find(p => p.id === 'ehive-one').variants;
  assert.equal((feed.match(/<item>/g)||[]).length, variants.length);
  for (const v of variants) {
    assert(feed.includes(`<g:mpn>${v.mpn}</g:mpn>`));
    assert(feed.includes(`<g:price>${v.price.toFixed(2)} EUR</g:price>`));
    assert(feed.includes(`<g:link>https://www.ehiv3.de/shop.html?variant=${v.id}</g:link>`));
  }
  assert(!feed.includes('<g:gtin>'));
});
test('AI-composed product titles and descriptions declare their source in structured XML attributes', () => {
  const items = [...buildFeed().matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]);
  assert.equal(items.length, 2);
  for (const [index, item] of items.entries()) {
    assert.doesNotMatch(item, /<g:(?:title|description)>/);
    for (const key of ['title','description']) {
      const block = item.match(new RegExp(`<g:structured_${key}>([\\s\\S]*?)<\\/g:structured_${key}>`));
      assert(block, `missing structured_${key}`);
      assert.match(block[1], /<g:digital_source_type>trained_algorithmic_media<\/g:digital_source_type>/);
      const content = block[1].match(/<g:content>([\s\S]*?)<\/g:content>/)[1];
      assert(content.length > 0);
      assert(content.length <= (key === 'title' ? 150 : 5000));
      assert(content.includes(index === 0 ? 'ohne' : 'mit evcc-Lizenz'));
    }
  }
});
test('Stock changes and XML escaping survive feed generation', () => {
  const catalog = readCatalog();
  catalog.products[0].variants[0].soldOut = true;
  catalog.products[0].variants[0].mpn = 'A&B';
  const feed = buildFeed(catalog);
  assert(feed.includes('<g:availability>out_of_stock</g:availability>'));
  assert(feed.includes('<g:mpn>A&amp;B</g:mpn>'));
  catalog.products[0].variants[0].price = undefined;
  assert.throws(() => buildFeed(catalog), /Missing price/);
});
test('Product offers and visible catalog links match both license options and prices', () => {
  const products = productGroup().hasVariant;
  for (const v of readCatalog().products[0].variants) {
    const offer = products.find(p => p.mpn === v.mpn).offers;
    assert.equal(Number(offer.price), v.price);
    const license = v.id === 'ehive-one-with-license' ? 'Mit' : 'Ohne';
    const query = `attribute_lizenz=${license}%20evcc-Lizenz`;
    assert.equal(offer.url, `https://ehive-shop.de/produkt/ehive-one/?${query}`);
    const link = read('ehive-one.html').split(`href="/katalog.html?artikel=ehive-one&amp;${query}">`)[1];
    assert.equal(link.split('</a>')[0].toLowerCase(), `${license.toLowerCase()} evcc-lizenz für ${v.price} €`);
  }
});
test('Product offers and feed agree on DE shipping; no stale delivery-time overrides', () => {
  const feed = buildFeed();
  const shippingBlocks = [...feed.matchAll(/<g:shipping>([\s\S]*?)<\/g:shipping>/g)].map(m => m[1]);
  assert.equal(shippingBlocks.length, 2);
  for (const offer of productGroup().hasVariant.map(p => p.offers)) {
    const shipping = offer.shippingDetails;
    assert.equal(shipping.shippingDestination.addressCountry, 'DE');
    assert.equal(Number(shipping.shippingRate.value), 6.9);
    assert.equal(shipping.shippingSettingsLink, 'https://ehive-shop.de/versand-und-lieferung/');
    assert.equal(shipping.deliveryTime, undefined);
    for (const block of shippingBlocks) {
      assert.match(block, /<g:country>DE<\/g:country>/);
      assert.match(block, /<g:price>6\.90 EUR<\/g:price>/);
      assert.doesNotMatch(block, /<(?:g:)?(?:min|max)_(?:handling|transit)_time>/);
    }
    assert.equal(offer.hasMerchantReturnPolicy.merchantReturnDays, 30);
    assert.equal(offer.hasMerchantReturnPolicy.applicableCountry, 'DE');
  }
  assert.match(read('ehive-one.html'), /bis zu 11 Werktage ab Bestellung/);
  assert.doesNotMatch(read('ehive-one.html'), /maximal 14 Werktage/);
});

test('30-day withdrawal window also covers split deliveries while refund and return shipment remain 14 days', () => {
  const html = read('widerruf.html');
  assert.equal(data('widerruf.html').hasMerchantReturnPolicy.merchantReturnDays, 30);
  assert.equal((html.match(/beträgt (?:die Widerrufsfrist )?dreißig Tage/g) || []).length, 2);
  assert.doesNotMatch(html, /Widerrufsfrist[^<.]*vierzehn/);
  assert.match(html, /spätestens binnen vierzehn Tagen[^<]*zurückzuzahlen/);
  assert.match(html, /spätestens binnen vierzehn Tagen[^<]*zurückzusenden/);
  assert.equal((html.match(/id="rueckgaberichtlinie"/g) || []).length, 1);
});

test('Two stable product IDs and distinct license options on the product page and in Merchant Center', () => {
  const variants = readCatalog().products[0].variants;
  const items = Array.from(buildFeed().matchAll(/<item>([\s\S]*?)<\/item>/g), m => m[1]);
  const page = productGroup();
  assert.deepEqual(Array.from(variants, v => v.id), ['ehive-one-no-license','ehive-one-with-license']);
  assert.equal(page['@type'],'ProductGroup');
  assert.equal(page.name,'eHive One');
  assert.equal(page.productGroupID,'EHIVE-ONE');
  assert.equal(page.hasVariant.length,2);
  for (const v of variants) {
    const row = items.find(item => item.includes(`<g:id>${v.id}</g:id>`));
    const p = page.hasVariant.find(p => p.sku === v.id);
    const info = variantInfo(v);
    assert.equal(p.mpn, v.mpn);
    assert.equal(p.offers.sku, v.id);
    assert.equal(p.offers.availability, 'https://schema.org/' + (v.soldOut ? 'OutOfStock' : 'InStock'));
    assert.equal(p.name,info.title);
    assert.equal(p.description,info.description);
    assert.equal(p.additionalProperty.value,info.option);
    assert.ok(row.includes(`<g:item_group_id>${page.productGroupID}</g:item_group_id>`));
    assert.ok(row.includes(`<g:item_group_title>${page.name}</g:item_group_title>`));
    assert.ok(row.includes(`<g:value>${info.option}</g:value>`));
    assert.ok(row.includes(`<g:mpn>${v.mpn}</g:mpn>`));
  }
});

test('All six images are accessible from the product gallery and listed separately in each feed item', () => {
  const site = 'https://www.ehiv3.de/';
  const files = [];
  for (const item of buildFeed().matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const images = Array.from(item[1].matchAll(/<g:(?:additional_)?image_link>([^<]+)/g), m=>m[1]);
    assert.equal(images.length,6);
    assert.equal(new Set(images).size,6);
    assert.equal(images[0],site+readCatalog().products[0].image);
    const group = productGroup();
    assert.deepEqual(group.image,images);
    for (const product of group.hasVariant) assert.deepEqual(product.image,images);
    const thumbs = read('ehive-one.html').split('<div class="one-thumbs">')[1].split('</div>')[0];
    assert.deepEqual(Array.from(thumbs.matchAll(/href="([^"]+)"/g), m=>site+m[1]), images);
    assert.equal((thumbs.match(/aria-current="true"/g)||[]).length,1);
    files.push(...Array.from(thumbs.matchAll(/src="([^"]+)"/g), m=>m[1]));
    files.push(...images.map(url=>url.slice(site.length)));
  }
  for (const file of new Set(files)) assert.ok(fs.statSync(path.join(root,file)).size > 1000,file);
});

test('AGB and product page state the same delivery limit for Germany', () => {
  for (const page of ['agb.html', 'ehive-one.html']) {
    assert.match(read(page), /bis zu 11 Werktage ab Bestellung/);
    assert.doesNotMatch(read(page), /bis zu 14 Werktage ab Bestellung/);
  }
});
