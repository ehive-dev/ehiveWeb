const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildFeed, readCatalog } = require('../tools/build-product-feed.cjs');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const data = name => JSON.parse(read(name).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
test('Published feed matches catalog prices, availability and assigned identifiers', () => {
  const feed = buildFeed();
  assert.equal(read('google-products.xml'), feed);
  const variants = readCatalog().products.find(p => p.id === 'ehive-one').variants;
  assert.equal((feed.match(/<item>/g)||[]).length, variants.length);
  for (const v of variants) {
    assert(feed.includes(`<g:mpn>${v.mpn}</g:mpn>`));
    assert(feed.includes(`<g:price>${v.price.toFixed(2)} EUR</g:price>`));
    assert(feed.includes(`?variant=${v.id}</g:link>`));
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
test('Shop and product offers match catalog and variant landing links', () => {
  const offers = data('shop.html').offers;
  const products = data('ehive-one.html')['@graph'].find(x=>x['@type']==='ProductGroup').hasVariant;
  for (const v of readCatalog().products[0].variants) {
    const offer = offers.find(o=>o.sku===v.id);
    const product = products.find(p=>p.mpn===v.mpn);
    assert.equal(Number(offer.price), v.price);
    assert.equal(Number(product.offers.price), v.price);
    assert.equal(offer.url, `https://www.ehiv3.de/shop.html?variant=${v.id}`);
    assert.equal(product.offers.url, offer.url);
  }
});
test('Google feed and every offer agree on DE shipping and the 5 to 14 day delivery range', () => {
  const feed = buildFeed();
  const shippingBlocks = [...feed.matchAll(/<g:shipping>([\s\S]*?)<\/g:shipping>/g)].map(m => m[1]);
  assert.equal(shippingBlocks.length, 2);
  const offers = [...data('shop.html').offers, ...data('ehive-one.html')['@graph'].find(x => x['@type'] === 'ProductGroup').hasVariant.map(p => p.offers)];
  for (const offer of offers) {
    const shipping = offer.shippingDetails;
    assert.equal(shipping.shippingDestination.addressCountry, 'DE');
    assert.equal(Number(shipping.shippingRate.value), 6.9);
    const {handlingTime: h, transitTime: t} = shipping.deliveryTime;
    assert.equal(h.minValue + t.minValue, 5);
    assert.equal(h.maxValue + t.maxValue, 14);
    assert.equal(h.unitCode, 'DAY');
    assert.equal(t.unitCode, 'DAY');
    for (const block of shippingBlocks) {
      for (const [key,value] of Object.entries({min_handling_time:h.minValue,max_handling_time:h.maxValue,min_transit_time:t.minValue,max_transit_time:t.maxValue})) {
        assert(block.includes(`<g:${key}>${value}</g:${key}>`));
      }
    }
    assert.equal(offer.hasMerchantReturnPolicy.merchantReturnDays, 30);
    assert.equal(offer.hasMerchantReturnPolicy.applicableCountry, 'DE');
  }
  for (const page of ['shop.html', 'ehive-one.html']) assert.match(read(page), /in der Regel 5, maximal 14 Werktage/);
});
test('30-day withdrawal window also covers split deliveries while refund and return shipment remain 14 days', () => {
  const html = read('widerruf.html');
  assert.equal(data('widerruf.html').hasMerchantReturnPolicy.merchantReturnDays, 30);
  assert.match(read('shop.html'), /Widerrufsfrist von 30 Tagen/);
  assert.equal((html.match(/beträgt (?:die Widerrufsfrist )?dreißig Tage/g) || []).length, 2);
  assert.doesNotMatch(html, /Widerrufsfrist[^<.]*vierzehn/);
  assert.match(html, /spätestens binnen vierzehn Tagen[^<]*zurückzuzahlen/);
  assert.match(html, /spätestens binnen vierzehn Tagen[^<]*zurückzusenden/);
  assert.equal((html.match(/id="rueckgaberichtlinie"/g) || []).length, 1);
});
