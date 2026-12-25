import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const src=await readFile(new URL('../../src/app.html',import.meta.url),'utf8');
const a=src.indexOf('/* ---------- verb progress, packed'), b=src.indexOf('/* ---------- end of packed verb progress');
const {vPack,vUnpack,vMissing,vDocOf,vPackMap,V_DOCS,V_MAIN}=new Function(src.slice(a,b)+';return {vPack,vUnpack,vMissing,vDocOf,vPackMap,V_DOCS,V_MAIN};')();
// the verbs and tenses of the app, to try every form there is
const da=src.indexOf('/* ---------- verb data'), db=src.indexOf('/* ---------- end of verb data ---------- */');
const L=new Function('esc',src.slice(da,db)+';return {V_LANGS,forms(l){ vUseLang(l); const o=[]; VERBS.forEach(v=>V_TENSES.forEach(t=>vPersonsOf(t.id).forEach(p=>o.push((l==="es"?"":l+":")+v.inf+"|"+t.id+"|"+p)))); return o; }};')(String);
const LIMIT=1048487, copy=x=>JSON.parse(JSON.stringify(x));
// put the documents back together
const join=docs=>{ const o={p:{},tr:{}}; V_DOCS.forEach(n=>{ const {p,tr,...rest}=vUnpack(docs[n]); Object.assign(o.p,p); Object.assign(o.tr,tr); Object.assign(o,rest); }); return o; };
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
const odd={'a|pres|1':{b:0,n:0,ok:0,due:0},'b|pres|1':{b:1.5,n:-1},'c,d|pres|0':{b:1},'e|pres|0':{b:1,odd:'?'},plain:{b:2},'f|pres|0':{},'g|pres|0':{b:1,last:null},'it:h|pres|0':{b:1}};
test('packing and unpacking gives back the same progress',()=>{
  const x=progress(3000); Object.assign(x.p,odd); assert.deepEqual(join(copy(vPack(x,V_DOCS))),x);
});
test('a save holds only the documents asked for, each with its own entries',()=>{
  const x=progress(3000), n=vDocOf('p','ser|pres|0'), d=vPack(x,[n]); assert.deepEqual(Object.keys(d),[n]);
  assert.ok(Object.keys(vUnpack(d[n]).p).every(k=>vDocOf('p',k)===n));
  assert.equal(vDocOf('p','fr:être|pres|0'),vDocOf('tr','fr|être')); assert.equal(vDocOf('p','ser|fut|3'),vDocOf('tr','es|ser'));
  assert.ok(V_DOCS.every(m=>/^[A-Za-z0-9_-]+$/.test(m)));
});
test('the documents stay where they are: a verb only ever moves when its document splits in two',()=>{
  // where each was with eight documents a language; sixteen since (Spanish at 1200 verbs, the others at 1750): 3 is now 3 or 3+8
  const at=k=>{ const [,l,n]=/^verbs3-(..)-(\d+)$/.exec(vDocOf('p',k)); return l+n%8; };
  assert.deepEqual(['ser|pres|0','hacer|pres|0','fr:être|pres|0','ca:ésser|pres|0'].map(at),['es3','es1','fr6','ca5']);
  assert.equal(V_DOCS.length,49);
});
test('the copy before this one, all in one text, is still read',()=>{
  const {upd,...x}=progress(3000), z=JSON.stringify({...x,p:vPackMap(x.p),tr:vPackMap(x.tr)}); assert.deepEqual(vUnpack({v:2,upd,z},2),{...x,upd});
});
test('an unknown or broken copy is refused',()=>{ assert.equal(vUnpack(null),null); assert.throws(()=>vUnpack({v:4,z:'{}'})); assert.throws(()=>vUnpack({v:3,z:'{"p":'})); });
test('what the cloud lacks is found, document by document',()=>{
  const x=progress(3000), docs=vPack(x,V_DOCS), got=()=>Object.fromEntries(V_DOCS.map(n=>[n,vUnpack(docs[n])])), miss=(f,g=got())=>{ const y=structuredClone(x); f(y,g); return [...vMissing(y,g)]; };
  assert.deepEqual(miss(()=>{}),[]);
  const k='verbo7|pres|0'; assert.deepEqual(miss(y=>{ y.p[k]={...y.p[k],last:T+1}; }),[vDocOf('p',k)]); assert.deepEqual(miss(y=>{ delete y.p[k]; }),[]);
  assert.deepEqual(miss(y=>{ y.tr['es|nuevo']={b:1}; }),[vDocOf('tr','es|nuevo')]);
  for(const f of [y=>{ y.off.ir={on:1,t:T}; },y=>{ y.hist.push({k,t:T+999}); },y=>{ y.days['2026-11-3'][T+999]=1; },y=>{ y.set.t++; }]) assert.deepEqual(miss(f),[V_MAIN]);
  const n=vDocOf('p',k); assert.deepEqual(miss((y,g)=>{ g[n]=null; }),[n]);
  assert.deepEqual([...vMissing({p:{},tr:{},off:{},foff:{},hist:[],days:{},set:{t:0}},Object.fromEntries(V_DOCS.map(m=>[m,null])))],[]);   // a new account writes nothing
});
test('every form of every tense fits, in each language',()=>{
  const x=progress(0); let i=0;
  for(const l of ['es','fr','ca']){ L.forms(l).forEach(k=>{ i++; x.p[k]={b:i%6,n:20+i%99,ok:20+i%60,r:1,due:T+i,last:T-i,f:T-9*i}; }); L.V_LANGS[l].verbs.forEach(v=>{ x.tr[l+'|'+v.inf]={b:1,n:40,ok:40,due:T,last:T,r:1,f:T,d:'f2i'}; }); }
  assert.ok(i>250000,String(i)); const docs=vPack(x,V_DOCS), size=n=>Buffer.byteLength(docs[n].z);
  for(const n of V_DOCS){ assert.ok(size(n)<LIMIT*.85,n+' '+size(n)); assert.ok(entries(docs[n])<10); }
  assert.ok(entries(progress(2900).p)>40000);
});
