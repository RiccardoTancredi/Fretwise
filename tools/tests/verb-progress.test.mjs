import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const src=await readFile(new URL('../../src/app.html',import.meta.url),'utf8');
const a=src.indexOf('/* ---------- verb progress, packed'), b=src.indexOf('/* ---------- end of packed verb progress');
const {vPack,vUnpack}=new Function(src.slice(a,b)+';return {vPack,vUnpack};')();
// what Firestore indexes: two entries for each value inside maps, one for each item of a list
const entries=v=>Array.isArray(v)?v.length+2:v&&typeof v==='object'?Object.values(v).reduce((n,x)=>n+entries(x),0):2;
const T=1798018243506;
function progress(n){
  const p={}, tr={}, days={}; let i=0;
  for(const l of ['','fr:','ca:']) for(let v=0;v<1000&&i<n;v++) for(const t of ['pres','pret','impf']) for(let q=0;q<6&&i<n;q++,i++) p[`${l}verbo${v}|${t}|${q}`]={b:i%6,n:i%40,ok:i%30,due:T+i,last:T-i,r:i%2,f:T-9*i};
  for(let k=0;k<3000;k++) tr[`${['es','fr','ca'][k%3]}|être${k}`]={b:1,n:1,ok:1,due:T,last:T,r:1,f:T,d:k%2?'f2i':'i2f'};
  for(let d=0;d<61;d++){ const m=days['2026-11-'+d]={}; for(let k=0;k<100;k++) m['fr:'+(T+k)]=k%2; }
  return {p,tr,days,off:{ser:{on:1,t:T}},foff:{},set:{goal:33,t:T},hist:Array.from({length:200},(_,k)=>({k:'ser|pres|0',ok:1,t:T+k,pr:'yo',prev:k%2?{b:0}:null})),upd:T};
}
test('packing and unpacking gives back the same progress',()=>{
  const x=progress(3000);
  Object.assign(x.p,{'a|pres|1':{b:0,n:0,ok:0,due:0},'b|pres|1':{b:1.5,n:-1},'c,d|pres|0':{b:1},'e|pres|0':{b:1,odd:'?'},plain:{b:2},'f|pres|0':{},'g|pres|0':{b:1,last:null}});
  const {v,...rest}=vUnpack(JSON.parse(JSON.stringify(vPack(x)))); assert.equal(v,undefined); assert.deepEqual(rest,x);
});
test('an unknown or broken copy is refused',()=>{ assert.equal(vUnpack(null),null); assert.throws(()=>vUnpack({v:3,z:'{}'})); assert.throws(()=>vUnpack({v:2,z:'{"p":'})); });
test('far more forms fit in one document than before',()=>{
  const old=progress(2900), {v,upd,z}=vPack(progress(12000));
  assert.ok(entries(old.p)>40000); assert.ok(entries({v,upd,z})<10); assert.ok(Buffer.byteLength(z)<1048487*.85,String(Buffer.byteLength(z)));
});
