const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validAggregate,structuredReviews,withAggregateRating}=require('../product-ratings.js');
const aggregate={'@type':'AggregateRating',ratingValue:4.5,ratingCount:2,bestRating:5,worstRating:1};
test('adds the same valid aggregate to both actual product structures and preserves offers',()=>{
 const fs=require('node:fs');
 for(const filename of ['shop.html','ehive-one.html']) {
  const html=fs.readFileSync(require('node:path').join(__dirname,'..',filename),'utf8');
  const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const result=withAggregateRating(data,aggregate);
  const target=result['@graph']?.find(n=>n['@type']==='ProductGroup')||result;
  assert.deepEqual(target.aggregateRating,aggregate);
  const original=data['@graph']?.find(n=>n['@type']==='ProductGroup')||data;
  if(original.offers)assert.deepEqual(target.offers,original.offers);
  if(original.hasVariant)assert.deepEqual(target.hasVariant,original.hasVariant);
  assert.equal(original.aggregateRating,undefined);
  const displaysReviews = filename === 'shop.html';
  assert.equal(/data-product-ratings/.test(html), displaysReviews);
  assert.equal(/<script[^>]+src="product-ratings\.js\?v=/.test(html), displaysReviews);
 }
});
test('does not emit invalid or empty ratings',()=>{
 for(const value of [null,{}, {...aggregate,ratingCount:0},{...aggregate,ratingCount:1.5},{...aggregate,ratingValue:6},{...aggregate,ratingValue:NaN}]) {
  assert.ok(!validAggregate(value));
  assert.equal(withAggregateRating({'@type':'Product',name:'eHive One',aggregateRating:aggregate},value).aggregateRating,undefined);
 }
});
test('does not apply eHive One ratings to unrelated products',()=>{
 assert.equal(withAggregateRating({'@type':'Product',name:'Netzteil'},aggregate).aggregateRating,undefined);
});
test('publishes only real review fields and attaches reviews to the matching product',()=>{
 const reviews=[{author:'Kunde',title:'Mein System',body:'Meine Erfahrung',rating:5,createdAt:'2026-11-23 18:00:00'},null,{author:'',body:'Text',rating:5},{author:'Name',body:'Text',rating:6}];
 const normalized=structuredReviews(reviews);
 assert.equal(normalized.length,1);
 assert.equal(normalized[0].author.name,'Kunde');
 assert.equal(normalized[0].datePublished,'2026-11-23');
 const result=withAggregateRating({'@type':'Product',name:'eHive One'},aggregate,reviews);
 assert.deepEqual(result.review,normalized);
 assert.equal(withAggregateRating(result,null,reviews).review,undefined);
 assert.deepEqual(structuredReviews({}),[]);
});
