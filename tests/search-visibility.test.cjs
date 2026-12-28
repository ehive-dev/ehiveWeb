const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readCatalog } = require('../tools/build-product-feed.cjs');
const { updateDates } = require('../tools/update-sitemap.cjs');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const origin = 'https://www.ehiv3.de/';
const sitemap = read('sitemap.xml');

test('Sitemap dates reflect the latest page edit and ignore shallow roots and unrelated builds', () => {
  const xml = '<loc>'+origin+'</loc>\n<lastmod>2026-02-01</lastmod><loc>'+origin+'shop.html</loc><lastmod>2026-03-01</lastmod>';
  const log = '@new 2026-09-10T00:01:00+02:00\n\nindex.html\n@old 2026-07-12T10:01:00Z\n\nindex.html\nshop.html';
  assert.equal(updateDates(xml, log, ['old']), xml.replace('02-01', '09-10'));
  assert.equal(updateDates(xml, log), xml.replace('02-01', '09-10').replace('03-01','07-12'));
});

test('Sitemap pages are canonical with one H1, distinct titles, descriptions and readable JSON-LD', () => {
  const pages = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
  assert.ok(pages.length > 50);
  assert.equal(new Set(pages).size, pages.length);
  const titles = new Set(), descriptions = new Set();
  for (const url of pages) {
    assert.ok(url.startsWith(origin));
    const html = read(url.slice(origin.length) || 'index.html');
    assert.ok(html.includes(`rel="canonical" href="${url}"`), url);
    assert.doesNotMatch(html, /<meta[^>]+noindex/i);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, url);
    const title = html.match(/<title>(.+?)<\/title>/i)?.[1];
    const desc = html.match(/<meta name="description" content="([^"]+)"/i)?.[1];
    assert.ok(title && desc && !titles.has(title) && !descriptions.has(desc), url);
    titles.add(title);
    descriptions.add(desc);
    for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)) JSON.parse(block[1]);
  }
});

test('Homepage device categories open matching manufacturer lists and keep the search accessible', () => {
  const home = read('index.html');
  const section = home.split('id="kompatibilitaet"')[1].split('</section>')[0];
  const categories = [...section.matchAll(/<button[^>]+data-integration="([^"]+)"[^>]*>/g)];
  assert.equal(categories.length, 6);
  for (const [button, key] of categories) {
    assert.match(button, /aria-controls="integration-dialog"/);
    assert.match(button, /aria-label="[^"]+"/);
    const template = home.split(`<template id="integration-${key}"`)[1].split('</template>')[0];
    const target = template.match(/data-href="kompatibilitaet\.html#([^"]+)"/)[1];
    assert.ok(read('kompatibilitaet.html').includes(`id="${target}"`));
    assert.match(template, /<li>/);
  }
  assert.match(section, /<form[^>]+action="kompatibilitaet\.html" method="get"/);
  assert.match(section, /<label for="device">/);
  assert.match(section, /<input id="device" name="device"/);
  const image = section.match(/<img src="([^"]+)"[^>]+alt="eHive One"/)[1];
  assert.ok(fs.existsSync(path.resolve(__dirname, '..', image)));
  assert.doesNotMatch(image, /thumbs\//);
});

test('Product links use the embedded catalog and advertised prices match the variants', () => {
  const variants = readCatalog().products.find(p => p.id === 'ehive-one').variants;
  for (const v of variants) {
    const price = v.price.toLocaleString('de-DE') + ' €';
    for (const file of ['ehive-one.html','evcc-hardware.html']) assert.ok(read(file).includes(price),file);
  }
  const link = 'href="/katalog.html?artikel=ehive-one"';
  assert.ok(read('ehive-one.html').includes(link + '>Varianten ab 369 € vergleichen</a>'));
  const first = read('evcc-hardware.html').indexOf(link);
  assert.ok(first >= 0 && first < read('evcc-hardware.html').indexOf('id="vergleich"'));
  for (const name of fs.readdirSync(path.resolve(__dirname, '..')).filter(n => n.endsWith('.html'))) {
    assert.doesNotMatch(read(name), /<a [^>]*href="(?:https:\/\/ehive-shop\.de\/produkt\/|\/?shop\.html)/i, name);
  }
});

test('Each video sitemap entry has a native player, captions, transcript and linked chapters', () => {
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m=>m[1]).filter(x=>x.includes('<video:video>'));
  assert.ok(entries.length >= 4);
  for (const entry of entries) {
    const url = entry.match(/<loc>(.*?)<\/loc>/)[1];
    const slug = url.slice(origin.length);
    assert.ok(read('videos.html').includes(`href="${slug}"`));
    const html = read(slug);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    assert.equal(data['@type'],'VideoObject');
    for (const [field, attr, tag] of [['contentUrl','src','content_loc'],['thumbnailUrl','poster','thumbnail_loc']]) {
      const file = data[field].slice(origin.length);
      assert.ok(fs.statSync(path.resolve(__dirname,'..',file)).size > 0);
      assert.ok(html.includes(`${attr}="${file}"`));
      assert.ok(entry.includes(`<video:${tag}>${data[field]}</video:${tag}>`));
    }
    assert.ok(read(html.match(/<track [^>]*src="([^"]+)"/)[1]).startsWith('WEBVTT'));
    assert.match(html, /Transkript lesen/);
    let offset = 0;
    for (const clip of data.hasPart) {
      assert.equal(clip.startOffset, offset);
      assert.ok(clip.endOffset > offset && html.includes(`href="?t=${offset}#film"`));
      assert.equal(clip.url, url+'?t='+offset+'#film');
      offset = clip.endOffset;
    }
    assert.ok(entry.includes(`<video:duration>${offset}</video:duration>`));
    assert.equal(data.duration,`PT${Math.floor(offset/60)}M${offset%60}S`);
  }
});

test('Redirects stay out of the sitemap and buying guides link to the new catalog', () => {
  for (const name of ['shop.html','cart.html']) assert.ok(!sitemap.includes('<loc>'+origin+name+'</loc>'));
  assert.ok(read('shop.html').includes('rel="canonical" href="https://ehive-shop.de/"'));
  assert.ok(read('cart.html').includes('noindex'));
  for (const slug of ['go-e-charger-core-ehive-one','go-e-charger-pro-ehive-one','warp4-charger-ehive-one']) {
    assert.ok(read('pv-ueberschussladen-evcc.html').includes('href="/katalog.html?artikel='+slug+'"'));
  }
  assert.ok(read('evcc-ohne-sponsortoken.html').includes('attribute_lizenz=Ohne%20evcc-Lizenz'));
});

test('Old shop bookmarks keep the license selection and never start the old payment flow', () => {
  const shop = read('shop.html');
  assert.match(shop, /name="robots" content="noindex"/);
  assert.doesNotMatch(shop, /<form|<select|<script [^>]*src=|application\/ld\+json|data-product-ratings|paypal/i);
  const script = shop.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [search, license] of [['', null], ['?variant=other', null],
      ['?variant=ehive-one-no-license', 'Ohne evcc-Lizenz'],
      ['?variant=ehive-one-with-license', 'Mit evcc-Lizenz']]) {
    let dest;
    const location = { href: origin + 'shop.html' + search, search, replace: url => { dest = new URL(url); } };
    require('node:vm').runInNewContext(script, { URL, URLSearchParams, location });
    assert.equal(dest.origin + dest.pathname, origin + 'katalog.html');
    assert.equal(dest.searchParams.get('artikel'), license ? 'ehive-one' : null);
    assert.equal(dest.searchParams.get('attribute_lizenz'), license);
  }
  assert.match(read('cart.html'), /content="0;url=https:\/\/ehive-shop\.de\/warenkorb\/"/);
  for (const path of ['shop.html', 'cart.html', 'partials/header.html', 'partials/footer.html', 'index.html']) {
    assert.doesNotMatch(read(path), /data-(?:paypal-slot|addon-slot|cart-redirect)|paypalobjects\.com\/ncp|href="\/?(?:shop|cart)\.html/, path);
  }
});

test('Catalog has one site header, a direct fallback and an independent checkout', () => {
  const page = read('katalog.html');
  assert.equal((page.match(/data-include="header"/g)||[]).length,1);
  assert.equal((page.match(/<iframe /g)||[]).length,1);
  assert.ok(page.includes('href="https://ehive-shop.de/"'));
  for(const name of ['index.html','partials/header.html']){
    assert.ok(read(name).includes('class="eh-shop" href="/katalog.html"'));
    assert.ok(read(name).includes('class="eh-cart" href="https://ehive-shop.de/warenkorb/"'));
  }
});

test('Catalog connects early and starts independently of the shared site scripts', () => {
  const head = read('katalog.html').split('</head>')[0];
  assert.match(head, /<link rel="preconnect" href="https:\/\/ehive-shop\.de\/"/);
  const scripts = [...head.matchAll(/<script defer src="\/([^"?]+)/g)];
  assert.deepEqual(scripts.map(m => m[1]), ['katalog.js', 'config.js', 'script.js']);
});

test('Catalog accepts only shop messages, safe product slugs and bounded heights', () => {
  function run(query) {
    const listeners = {};
    const frame = {contentWindow:{},style:{},classList:{add(){}}};
    const fallback = {querySelector:()=>({})};
    const document = {getElementById:id=>id==='katalog'?frame:id==='retry'?null:fallback,querySelector:()=>null};
    const window = {addEventListener:(key,handler)=>listeners[key]=handler};
    const location = new URL(origin + 'katalog.html' + query);
    require('node:vm').runInNewContext(read('katalog.js'),{document,window,location,URL,scrollY:0,setTimeout(){},clearTimeout(){}});
    return {frame,send:listeners.message};
  }
  assert.equal(run('?artikel=ehive-one').frame.src,'https://ehive-shop.de/produkt/ehive-one/?eh_katalog=1');
  for (const license of ['Ohne', 'Mit']) {
    const query = 'attribute_lizenz=' + license + '%20evcc-Lizenz';
    const url = new URL(run('?artikel=ehive-one&' + query + '&add-to-cart=1').frame.src);
    assert.equal(url.searchParams.get('attribute_lizenz'), license + ' evcc-Lizenz');
    assert.equal(url.searchParams.get('eh_katalog'), '1');
    assert.ok(!url.searchParams.has('add-to-cart'));
    assert.ok(!run('?artikel=netzteil&' + query).frame.src.includes('attribute_lizenz'));
  }
  assert.ok(!run('?artikel=ehive-one&attribute_lizenz=unknown').frame.src.includes('attribute_lizenz'));
  const {frame,send}=run('?artikel=../kasse/&add-to-cart=123');
  assert.equal(frame.src,'https://ehive-shop.de/?kategorie=alle&eh_katalog=1');
  const valid={origin:'https://ehive-shop.de',source:frame.contentWindow,data:{type:'ehive:catalog',height:1111}};
  send({...valid,origin:'https://example.com'});
  send({...valid,source:{}});
  send({...valid,data:{...valid.data,height:999999}});
  assert.equal(frame.style.height,undefined);
  send(valid);
  assert.equal(frame.style.height,'1111px');
});

test('Catalog offers a single manual retry, preserves the destination and clears both timers on success', () => {
  for (const delay of [0, 8000, 30000]) {
    const scheduled=new Map(), listeners={}, anchor={};
    const frame={contentWindow:{},style:{},classList:{add(){}}};
    const loading={hidden:true,classList:{add(){}}};
    const fallback={querySelector:()=>anchor};
    const retry={hidden:true,addEventListener:(k,fn)=>{listeners[k]=fn;}};
    const elements={katalog:frame,loading,fallback,retry};
    const document={getElementById:id=>elements[id],querySelector:()=>null};
    const window={addEventListener:(k,fn)=>{listeners[k]=fn;}};
    let reloads=0;
    const location={href:origin+'katalog.html?artikel=ehive-one',reload:()=>{reloads++;}};
    require('node:vm').runInNewContext(read('katalog.js'),{
      document,window,location,URL,scrollY:0,
      setTimeout(fn,ms){scheduled.set(ms,fn); return ms;},
      clearTimeout(ms){scheduled.delete(ms);}
    });
    assert.equal(fallback.hidden,true);
    assert.equal(loading.hidden,false);
    assert.equal(anchor.href,'https://ehive-shop.de/produkt/ehive-one/');
    if(delay>=8000){
      scheduled.get(8000)();
      assert.equal(fallback.hidden,false);
      assert.equal(retry.hidden,true);
      assert.match(loading.textContent,/lädt noch/);
    }
    if(delay>=30000){
      scheduled.get(30000)();
      assert.equal(retry.hidden,false);
      assert.equal(reloads,0);
      listeners.click();
      assert.equal(reloads,1);
    }
    listeners.message({origin:'https://ehive-shop.de',source:frame.contentWindow,data:{type:'ehive:catalog',height:910}});
    assert.equal(scheduled.size,0);
    assert.equal(fallback.hidden,true);
    assert.equal(loading.hidden,true);
    assert.equal(frame.style.height,'910px');
  }
});

test('HEMS guide is indexable and linked from the strongest existing landing pages', () => {
  assert.ok(sitemap.includes('<loc>'+origin+'evcc-hems.html</loc>'));
  const guide=read('evcc-hems.html');
  assert.match(guide, /<h1>evcc als HEMS:/);
  assert.match(guide, /Home Energy Management System/);
  for (const file of ['index.html','partials/header.html','ehive-one.html','evcc-hardware.html','kompatibilitaet.html','evcc.html','wissen.html','news.html','pv-ueberschussladen-evcc.html','evcc-ohne-cloud.html']) {
    assert.ok(read(file).includes('href="evcc-hems.html"'),file);
  }
  for(const file of ['ehive-one.html','evcc-hardware.html','kompatibilitaet.html','fachbetriebe.html','video-inbetriebnahme.html','video-evcc-geraete.html']) {
    assert.ok(guide.includes('href="'+file+'"'),file);
  }
  assert.ok(guide.includes('href="/katalog.html?artikel=ehive-one"'));
});


test('HEMS topic cluster is crawlable, intent-specific and has static inbound links', () => {
  const guides = ['hems-14a-enwg.html','hems-vergleich.html'];
  for (const name of guides) {
    const page = read(name);
    assert.ok(sitemap.includes('<loc>'+origin+name+'</loc>'),name);
    assert.match(page, /<meta property="og:url" content="https:\/\/www\.ehiv3\.de\//);
    const data = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    assert.equal(data['@graph'][0].mainEntityOfPage,origin+name);
    assert.equal(data['@graph'][1]['@type'],'BreadcrumbList');
    for (const source of ['index.html','evcc-hems.html','ehive-one.html','wissen.html','news.html','partials/header.html','partials/footer.html']) {
      assert.ok(read(source).includes('href="'+name+'"'),source+' -> '+name);
    }
    for (const href of [...page.matchAll(/href="([^"#:?]+\.html)(?:#[^"]*)?"/g)].map(m=>m[1])) assert.ok(fs.existsSync(path.resolve(__dirname,'..',href)),name+' -> '+href);
  }
  const guide=read(guides[0]);
  assert.match(guide, /<h1>HEMS für §14a EnWG/);
  assert.match(guide, /ehive-one-fnn/);
  assert.match(guide, /ioManager ab Version 1\.1\.3/);
  assert.match(guide, /https:\/\/docs\.evcc\.io\/de\/external-limit\/ehive-one\//);
  assert.match(guide, /https:\/\/www\.bundesnetzagentur\.de\//);
  assert.match(guide, /EEBUS-Zertifizierung.*nicht zugesichert/i);
  assert.ok(read('regulatorik-energiemanagement.html').includes('href="hems-14a-enwg.html"'));
  assert.match(read(guides[1]), /<h1>HEMS Vergleich:/);
  assert.match(read(guides[1]), /kein unabhängiger Produkttest/);
});

test('Reported legacy product 404 is a targeted redirect, not a duplicate sitemap URL', () => {
  const redirect = read('produkt/ehive-one/index.html');
  const target = '/katalog.html?artikel=ehive-one';
  assert.ok(redirect.includes('rel="canonical" href="https://ehive-shop.de/produkt/ehive-one/"'));
  assert.ok(redirect.includes('http-equiv="refresh" content="0;url='+target+'"'));
  assert.ok(redirect.includes('href="'+target+'"'));
  for(const name of ['produkt/ehive-one/','produkt/ehive-one/index.html','katalog.html?artikel=ehive-one','shop.html?variant=ehive-one-no-license']) assert.ok(!sitemap.includes('<loc>'+origin+name+'</loc>'),name);
  assert.ok(read('katalog.html').includes('rel="canonical" href="https://ehive-shop.de/"'));
});
