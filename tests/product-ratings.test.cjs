const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validAggregate,structuredReviews,withAggregateRating}=require('../product-ratings.js');
const aggregate={'@type':'AggregateRating',ratingValue:4.5,ratingCount:2,bestRating:5,worstRating:1};
test('preserves product variants and leaves unpublished ratings off the product page',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync(require('node:path').join(__dirname,'..','ehive-one.html'),'utf8');
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 const result=withAggregateRating(data,aggregate);
 const target=result['@graph'].find(n=>n['@type']==='ProductGroup');
 const original=data['@graph'].find(n=>n['@type']==='ProductGroup');
 assert.deepEqual(target.aggregateRating,aggregate);
 assert.deepEqual(target.hasVariant,original.hasVariant);
 assert.equal(original.aggregateRating,undefined);
 assert.doesNotMatch(html,/data-product-ratings|product-ratings\.js/);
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
