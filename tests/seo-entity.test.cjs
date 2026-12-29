const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const schemas = p => [...read(p).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m => {const d=JSON.parse(m[1]); return d['@graph'] || [d];});
test('Website and product variants share stable entity identifiers, prices and direct offer URLs', () => {
  const org=schemas('index.html').find(x=>x['@type']==='Organization');
  const site=schemas('index.html').find(x=>x['@type']==='WebSite');
  const group=schemas('ehive-one.html').find(x=>x['@type']==='ProductGroup');
  assert.equal(site.publisher['@id'],org['@id']);
  assert.equal(group.manufacturer['@id'],org['@id']);
  assert.equal(group.brand['@id'],org.brand['@id']);
  assert.equal(group.subjectOf.length,2);
  assert.match(read('ehive-one.html'),/https:\/\/docs\.evcc\.io\/de\/installation\/hardware\/ehive-one\//);
  for (const product of group.hasVariant) {
    assert.equal(product.isVariantOf['@id'],group['@id']);
    assert.equal(product.manufacturer['@id'],org['@id']);
    assert.equal(product.brand['@id'],org.brand['@id']);
    assert.equal(product.url,product.offers.url);
    assert.equal(product.offers['@type'],'Offer');
    assert.ok(['EHIVE-ONE-BASE','EHIVE-ONE-EVCC'].includes(product.mpn));
    assert.ok(!product.gtin && !product.gtin13);
  }
  assert.equal(new Set(group.hasVariant.map(v=>v.mpn)).size,2);
});
test('Named hardware comparison links to official sources and distinguishes documented facts from a test', () => {
  const guide=read('hems-vergleich.html');
  for(const id of ['ehive-one','awatt-hems-pro','soluxion-hems-plus']) {
    assert.ok(guide.includes('https://docs.evcc.io/de/installation/hardware/'+id+'/'));
  }
  assert.match(guide,/kein Labortest/);
  assert.match(guide,/id="evcc-geraete"/);
  assert.match(guide,/href="#evcc-geraete"/);
});
test('Updated cloud and optimization guides explain data dependency and use self-canonical URLs', () => {
  const cloud=read('evcc-ohne-cloud.html');
  assert.match(cloud,/Lokale Berechnung und externe Datenbeschaffung sind getrennte Aufgaben/);
  assert.ok(cloud.includes('rel="canonical" href="https://www.ehiv3.de/evcc-ohne-cloud.html"'));
  const article=schemas('evcc-ohne-cloud.html').find(x=>x['@type']==='Article');
  assert.equal(article.mainEntityOfPage,'https://www.ehiv3.de/evcc-ohne-cloud.html');
  assert.match(read('evcc-hems.html'),/Ein lokal berechneter Plan ist nicht gleichbedeutend/);
});
