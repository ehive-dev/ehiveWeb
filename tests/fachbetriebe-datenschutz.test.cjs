const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const page = 'fachbetriebe-datenschutz.html';
const html = read(page);
test('The public dealer notice is accessible without session or device data', () => {
  for (const file of ['fachbetriebe.html','datenschutz.html']) {
    assert.ok(read(file).includes('href="'+page+'"'));
  }
  assert.equal(read('sitemap.xml').split('/'+page+'</loc>').length,2);
  assert.doesNotMatch(html,/<(?:form|iframe|input)\b|#ehive=|wp-admin|mein-konto|localStorage|sessionStorage|<script\s+src=/i);
  for (const [,target] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (/^(https:|mailto:)/.test(target)) continue;
    const [file,fragment] = target.replace(/^\//,'').split('#');
    const doc = file ? read(file.split('?')[0]) : html;
    if (fragment) assert.ok(doc.includes('id="'+fragment+'"'),target);
  }
});
test('Dealer declaration, transfer, termination, retention and older firmware are distinct', () => {
  for (const phrase of ['fünf Minuten','geschlossener Fernwartung','Abnahme','Verbindung löschen',
    '24 Stunden','20 Einträge','1.2.0','Zeitserver','Cloudflare','evcc.cloud','IONOS',
    'offene Zuordnungsanfrage','keine Kennung','nicht an das Händlerportal gesendet',
    'Ich habe die Datenschutzhinweise gelesen und den Kunden vorab über die Datenübertragung für diese Anlage informiert.',
    'separate Freigabe','Art. 6','widersprechen']) {
    assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),phrase);
  }
});
