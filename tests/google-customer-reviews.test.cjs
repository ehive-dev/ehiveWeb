const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const front=require('../google-customer-reviews.js');
const worker=()=>import('../services/google-customer-reviews/worker.mjs');
const NOW=Date.parse('2026-12-01T10:00:00Z');
const ORDER='ORDER123456789012';
const CAPTURE='CAPTURE1234567890';
function fixtures() {
 const capture={id:CAPTURE,status:'COMPLETED',create_time:'2026-12-01T09:00:00Z',amount:{currency_code:'EUR',value:'375.90'},supplementary_data:{related_ids:{order_id:ORDER}}};
 const order={id:ORDER,status:'COMPLETED',payer:{email_address:'buyer@example.com'},purchase_units:[{payee:{merchant_id:'OURMERCHANT'},shipping:{address:{country_code:'DE'}},payments:{captures:[{id:CAPTURE}]}}]};
 const input={reference:CAPTURE,kind:'capture',email:'buyer@example.com',consent:true};
 return {order,capture,input};
}
test('PayPal return parameters are recognized without trusting payment status or country',()=>{
 assert.deepEqual(front.returnDetails('?tx=ABC123456789&payer_email=a%40b.de&st=Completed&country=US'),{reference:'ABC123456789',kind:'capture',email:'a@b.de'});
 assert.equal(front.returnDetails('?token=ABC123456789').kind,'order');
 assert.equal(front.validDetails({merchant_id:5902327336,order_id:ORDER,email:'a@b.de',delivery_country:'DE',estimated_delivery_date:'2026-12-21'}),true);
 assert.equal(front.validDetails({merchant_id:1}),false);
});
test('only completed matching merchant, payer and linked capture produce the Google payload',async()=>{
 const {reviewDetails}=await worker();
 const {order,capture,input}=fixtures();
 const result=reviewDetails(order,capture,input,'OURMERCHANT',NOW);
 assert.equal(result.email,'buyer@example.com');
 assert.equal(result.order_id,ORDER);
 assert.equal(result.delivery_country,'DE');
 assert.equal(result.merchant_id,5902327336);
 assert.equal(Object.keys(result).length,5);
 for(const change of [
  o=>o.status='APPROVED',o=>o.payer.email_address='someone@example.com',
  o=>o.purchase_units[0].payee.merchant_id='OTHER',o=>delete o.purchase_units[0].shipping,
  o=>o.purchase_units[0].shipping.address.country_code='ZZ',o=>o.purchase_units[0].shipping.address.country_code='US',o=>o.purchase_units[0].payments.captures[0].id='OTHER1234567890'
 ]) {
  const o=structuredClone(order);change(o);assert.equal(reviewDetails(o,capture,input,'OURMERCHANT',NOW),null);
 }
 for(const value of ['PENDING','REFUNDED','PARTIALLY_REFUNDED']) assert.equal(reviewDetails(order,{...capture,status:value},input,'OURMERCHANT',NOW),null);
 assert.equal(reviewDetails(order,{...capture,amount:{currency_code:'USD',value:'10'}},input,'OURMERCHANT',NOW),null);
 assert.equal(reviewDetails(order,capture,input,'OURMERCHANT',NOW+31*86400000),null);
 assert.equal(reviewDetails(order,capture,input,'OURMERCHANT',NOW-86400000),null);
});
test('delivery estimate skips weekends, nationwide holidays and year boundaries',async()=>{
 const {estimatedDeliveryDate}=await worker();
 assert.equal(estimatedDeliveryDate('2026-12-24T10:00:00Z',1),'2026-12-28');
 assert.equal(estimatedDeliveryDate('2026-12-31T10:00:00Z',1),'2027-01-04');
 assert.equal(estimatedDeliveryDate('2026-04-02T10:00:00Z',1),'2026-04-07');
});
test('HTTP handler rejects missing consent, untrusted origins, missing secrets and throttled requests before PayPal reads',async()=>{
 const {handleRequest}=await worker();
 let calls=0;const noFetch=()=>{calls++;throw Error('must not fetch')};
 const env={PAYPAL_CLIENT_ID:'test',PAYPAL_CLIENT_SECRET:'test',PAYPAL_ENVIRONMENT:'live',PAYPAL_MERCHANT_ID:'OURMERCHANT',REVIEW_REQUESTS:{limit:async()=>({success:true})}};
 const req=(data,origin='https://www.ehiv3.de')=>new Request('https://worker.test/verify',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
 const {input}=fixtures();
 assert.equal((await handleRequest(req(input,'https://evil.example'),env,noFetch)).status,403);
 assert.equal((await handleRequest(req({...input,consent:false}),env,noFetch)).status,400);
 assert.equal((await handleRequest(req(input),{...env,PAYPAL_CLIENT_SECRET:''},noFetch)).status,503);
 assert.equal((await handleRequest(req(input),{...env,REVIEW_REQUESTS:{limit:async()=>({success:false})}},noFetch)).status,429);
 assert.equal(calls,0);
});
test('HTTP verification uses only OAuth and GETs, returns no unverified personal data on mismatch',async()=>{
 const {handleRequest}=await worker();
 const {order,capture,input}=fixtures();
 capture.create_time=new Date().toISOString();
 const calls=[];
 const mock=async(url,init)=>{
  calls.push({url,method:init.method});
  return Response.json(url.endsWith('/oauth2/token')?{access_token:'test-token',expires_in:300}:url.includes('/captures/')?capture:order);
 };
 const env={PAYPAL_CLIENT_ID:'test-flow',PAYPAL_CLIENT_SECRET:'test-secret',PAYPAL_ENVIRONMENT:'live',PAYPAL_MERCHANT_ID:'OURMERCHANT',REVIEW_REQUESTS:{limit:async()=>({success:true})}};
 const req=data=>new Request('https://worker.test/verify',{method:'POST',headers:{Origin:'https://www.ehiv3.de','Content-Type':'application/json'},body:JSON.stringify(data)});
 const response=await handleRequest(req(input),env,mock);
 assert.equal(response.status,200);assert.equal((await response.json()).details.email,input.email);
 assert.equal(calls.filter(x=>x.method==='POST').length,1);
 assert(calls.find(x=>x.method==='POST').url.endsWith('/oauth2/token'));
 const bad=await handleRequest(req({...input,email:'wrong@example.com'}),env,mock);
 assert.equal(bad.status,404);assert(!JSON.stringify(await bad.json()).includes('buyer@example.com'));
});
test('confirmation page requires consent and loads Google only through the verified success path',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','success.html'),'utf8');
 const script=fs.readFileSync(path.join(__dirname,'..','google-customer-reviews.js'),'utf8');
 assert(html.startsWith('<!doctype html>'));
 assert.match(html,/name="consent" type="checkbox" required/);
 assert.match(html,/name="referrer" content="no-referrer"/);
 assert.doesNotMatch(html,/<script[^>]+src="https:\/\/apis\.google/);
 assert.match(script,/!result\.verified \|\| !validDetails/);
 assert.match(script,/history\.replaceState/);
});
