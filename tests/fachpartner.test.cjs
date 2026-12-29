const test=require('node:test');
const assert=require('node:assert/strict');
const {nearby,distance}=require('../fachpartner.js');
const ref={lat:48,lon:12};
const at=(km,radius_km)=>({...ref,lat:48+km/6371*180/Math.PI,radius_km});
test('Both radii include their boundary and exclude the next metre',()=>{
  for(const r of [25,50,100,200]){
    assert.equal(nearby([at(r,r)],ref,r).length,1);
    assert.deepEqual(nearby([at(r+.001,r)],ref,200),[]);
    assert.deepEqual(nearby([at(r+.001,200)],ref,r),[]);
  }
});
test('Empty, same location and ascending distance',()=>{
  assert.equal(distance(ref,ref),0);
  assert.deepEqual(nearby([],ref,100),[]);
  assert.deepEqual(nearby([at(32,50),at(10,25)],ref,100).map(p=>Math.round(p.km)),[10,32]);
});
