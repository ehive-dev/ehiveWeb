const ORIGINS = new Set(['https://www.ehiv3.de', 'https://ehiv3.de']);
const ID = /^[A-Z0-9]{10,32}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let tokenCache;

function reply(data, status, origin) {
  return Response.json(data, {status, headers: {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'
  }});
}

// Conservative estimate from the agreed maximum: 14 business days after payment.
// Exclude weekends and nationwide German public holidays.
function holidays(year) {
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4;
  const f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30;
  const i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
  const month=Math.floor((h+l-7*m+114)/31),day=(h+l-7*m+114)%31+1;
  const easter=new Date(Date.UTC(year,month-1,day));
  const dates=new Set(['01-01','05-01','10-03','12-25','12-26'].map(x=>`${year}-${x}`));
  for(const offset of [-2,1,39,50]) {
    const date=new Date(easter);date.setUTCDate(date.getUTCDate()+offset);dates.add(date.toISOString().slice(0,10));
  }
  return dates;
}
export function estimatedDeliveryDate(paidAt, days=14) {
  const date=new Date(paidAt);
  if(!Number.isFinite(date.getTime())) throw new Error('Invalid payment date');
  let count=0;
  while(count<days) {
    date.setUTCDate(date.getUTCDate()+1);
    if(![0,6].includes(date.getUTCDay()) && !holidays(date.getUTCFullYear()).has(date.toISOString().slice(0,10))) count++;
  }
  return date.toISOString().slice(0,10);
}

export function reviewDetails(order, capture, input, merchantId, now=Date.now()) {
  const units=order?.purchase_units;
  const paidAt=Date.parse(capture?.create_time);
  const payerEmail=order?.payer?.email_address || order?.payment_source?.paypal?.email_address;
  if(order?.status!=='COMPLETED' || capture?.status!=='COMPLETED' || !ID.test(order.id || '')
    || !ID.test(capture.id || '') || !Array.isArray(units) || !units.length
    || !Number.isFinite(paidAt) || paidAt>now+5*60*1000 || now-paidAt>30*86400000
    || capture.amount?.currency_code!=='EUR' || !(Number(capture.amount?.value)>0)
    || typeof payerEmail!=='string' || payerEmail.toLowerCase()!==input.email.toLowerCase()
    || units.some(unit=>unit.payee?.merchant_id!==merchantId)) return null;
  const countries=new Set(units.map(unit=>unit.shipping?.address?.country_code));
  if(countries.size!==1) return null;
  const country=[...countries][0];
  // The agreed delivery estimate currently covers Germany only.
  if(country!=='DE') return null;
  const captures=units.flatMap(unit=>unit.payments?.captures || []);
  if(!captures.some(value=>value.id===capture.id)) return null;
  if(input.kind==='capture' && input.reference!==capture.id) return null;
  if(input.kind==='order' && input.reference!==order.id) return null;
  const related=capture.supplementary_data?.related_ids?.order_id;
  if(related && related!==order.id) return null;
  return {merchant_id:5902327336, order_id:order.id, email:payerEmail,
    delivery_country:country, estimated_delivery_date:estimatedDeliveryDate(capture.create_time)};
}

async function paypalJson(url, init, fetcher) {
  const response=await fetcher(url,{...init,signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw new Error(init.method==='GET' && [400,404,422].includes(response.status) ? 'not_found' : 'upstream');
  return response.json();
}
async function accessToken(env, fetcher) {
  if(tokenCache?.client===env.PAYPAL_CLIENT_ID && tokenCache.until>Date.now()) return tokenCache.value;
  const result=await paypalJson('https://api-m.paypal.com/v1/oauth2/token',{
    method:'POST',headers:{'Authorization':'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),
      'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'
  },fetcher);
  if(typeof result.access_token!=='string' || !result.access_token) throw new Error('upstream');
  tokenCache={client:env.PAYPAL_CLIENT_ID,value:result.access_token,until:Date.now()+Math.max(1,Number(result.expires_in || 300)-60)*1000};
  return result.access_token;
}

export async function handleRequest(request, env, fetcher=fetch) {
  const url=new URL(request.url),origin=request.headers.get('Origin');
  if(request.method==='GET' && url.pathname==='/health') return Response.json({status:'ok',configured:!!(env.PAYPAL_CLIENT_ID&&env.PAYPAL_CLIENT_SECRET&&env.REVIEW_REQUESTS)},{headers:{'Cache-Control':'no-store'}});
  if(url.pathname!=='/verify') return new Response('Not found',{status:404});
  if(!ORIGINS.has(origin)) return new Response('Forbidden',{status:403});
  if(request.method==='OPTIONS') return reply({},200,origin);
  if(request.method!=='POST') return reply({error:'Methode nicht erlaubt.'},405,origin);
  if(!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({error:'Ungültige Anfrage.'},415,origin);
  if(!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET || !env.REVIEW_REQUESTS || env.PAYPAL_ENVIRONMENT!=='live' || !env.PAYPAL_MERCHANT_ID) return reply({error:'Die Bestellprüfung ist gerade nicht verfügbar.'},503,origin);
  const limited=await env.REVIEW_REQUESTS.limit({key:'review:'+request.headers.get('CF-Connecting-IP')});
  if(!limited.success) return reply({error:'Bitte warte eine Minute und versuche es erneut.'},429,origin);
  let input;
  try {
    const reader=request.body?.getReader();
    if(!reader) return reply({error:'Ungültige Anfrage.'},400,origin);
    const decoder=new TextDecoder();let body='',bytes=0;
    while(true) {
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.byteLength;
      if(bytes>2048){await reader.cancel();return reply({error:'Anfrage zu groß.'},413,origin);}
      body+=decoder.decode(value,{stream:true});
    }
    body+=decoder.decode();
    input=JSON.parse(body);
    input.email=String(input.email || '').trim();input.reference=String(input.reference || '').trim().toUpperCase();
    if(!EMAIL.test(input.email) || input.email.length>254 || !ID.test(input.reference)
      || !['order','capture'].includes(input.kind) || input.consent!==true) return reply({error:'Bitte prüfe Bestellreferenz, E-Mail und Zustimmung.'},400,origin);
  }catch{return reply({error:'Ungültige Anfrage.'},400,origin);}
  try {
    const token=await accessToken(env,fetcher);
    const get=path=>paypalJson('https://api-m.paypal.com'+path,{method:'GET',headers:{Authorization:'Bearer '+token}},fetcher);
    let order,capture;
    if(input.kind==='capture') {
      capture=await get('/v2/payments/captures/'+input.reference);
      const orderId=capture.supplementary_data?.related_ids?.order_id;
      if(!ID.test(orderId || '')) throw new Error('not_found');
      order=await get('/v2/checkout/orders/'+orderId);
    }else{
      order=await get('/v2/checkout/orders/'+input.reference);
      const captures=(order.purchase_units || []).flatMap(unit=>unit.payments?.captures || []);
      if(captures.length!==1 || !ID.test(captures[0].id || '')) throw new Error('not_found');
      capture=await get('/v2/payments/captures/'+captures[0].id);
    }
    const details=reviewDetails(order,capture,input,env.PAYPAL_MERCHANT_ID);
    if(!details) throw new Error('not_found');
    return reply({verified:true,details},200,origin);
  }catch(error){
    return reply({error:error.message==='not_found' ? 'Die Bestellung konnte mit diesen Angaben nicht bestätigt werden. Bitte prüfe die PayPal-Referenz und die bei PayPal verwendete E-Mail-Adresse.' : 'Die Bestellprüfung ist gerade nicht verfügbar. Bitte versuche es später erneut.'},error.message==='not_found'?404:503,origin);
  }
}
export default {fetch(request, env) {return handleRequest(request, env);}};
