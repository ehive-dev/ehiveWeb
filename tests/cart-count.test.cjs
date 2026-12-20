const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const src = fs.readFileSync(require.resolve('../script.js'), 'utf8');
const code = src.slice(src.indexOf('  function renderCartCount('),src.indexOf('  function syncViewportWidthVar('));
function openPage(referrer,hash) {
  const link={dataset:{},setAttribute(name,value){this[name]=value;}}, mobile={}, events={};
  const frame={contentWindow:{}};
  const data = new Map(), pending=new Map();
  const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
  const page={URL,URLSearchParams,location:new URL('https://www.ehiv3.de/'+hash),
    localStorage:storage(data),sessionStorage:storage(pending),
    history:{replaceState(s,t,url){page.location=new URL(url);}},
    window:{addEventListener:(k,fn)=>events[k]=fn},
    document:{referrer,querySelectorAll:()=>[link],querySelector:()=>mobile,getElementById:()=>frame,addEventListener(){}}
  };
  vm.runInNewContext(code+'\ninitCartCount()();',page);
  return {page,link,mobile,events,frame,pending};
}
const shop='https://ehive-shop.de';
test('Quantity in mobile and desktop navigation, anchors, 99+ and empty carts',()=>{
  const {page,link,mobile}=openPage(shop+'/warenkorb/','#eh-cart=3&energiesystem');
  assert.equal(page.location.hash,'#energiesystem');
  assert.equal(mobile.textContent,'Warenkorb (3)');
  assert.equal(link.dataset.count,'3');
  page.renderCartCount(124);
  assert.equal(link.dataset.count,'99+');
  assert.equal(link['aria-label'],'Warenkorb öffnen, 124 Artikel');
  page.renderCartCount(0);
  assert.equal(link.dataset.count,undefined);
  assert.equal(mobile.textContent,'Warenkorb');
});
test('Only the embedded shop can register a quantity check after Back',async()=>{
  const {page,events,frame,pending,link}=openPage('https://example.org/','#eh-cart=20');
  assert.equal(link.dataset.count,undefined);
  const event={origin:shop,source:frame.contentWindow,data:{type:'ehive:cart-check',ref:'a'.repeat(32)}};
  events.message({...event,source:{}});
  events.message({...event,origin:'https://example.org'});
  assert.equal(pending.size,0);
  events.message(event);
  assert.equal(pending.size,1);
  let request;
  page.fetch=async(url,o)=>{request=[url,o.credentials];return {ok:true,json:async()=>2};};
  await events.pageshow();
  assert.deepEqual(request,[shop+'/?wc-ajax=eh_badge','omit']);
  assert.equal(link.dataset.count,'2');
  assert.equal(pending.size,0);
});
