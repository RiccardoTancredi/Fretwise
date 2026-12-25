import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// the verb data block of the app is pure: run it on its own
const src=await readFile(new URL('../../src/app.html',import.meta.url),'utf8');
const a=src.indexOf('/* ---------- verb data'), b=src.indexOf('/* ---------- end of verb data ---------- */');
const esc=s=>String(s);
const V=new Function('esc',src.slice(a,b)+';return {VERBS,V_TENSES,vConj,vRegConj,vForm,vKind,vMark,vLevel,vVerb,vPersonsOf,vInfo};')(esc);

test('every verb has every form of every tense',()=>{
  assert.equal(V.VERBS.length,1800);
  for(const v of V.VERBS) for(const t of V.V_TENSES) for(const p of V.vPersonsOf(t.id)){
    const f=V.vForm(v,t.id,p);
    assert.ok(f&&!/undefined|null/.test(f),`${v.inf} ${t.id} ${p}: ${f}`);
  }
  for(const v of V.VERBS){ const c=V.vConj(v); for(const k of ['pres','pret','impf','fut','cond','spres','sira','sise']) assert.equal(c[k].length,6,`${v.inf} ${k}`); }
});

test('forms, compound tenses and the imperatives',()=>{
  const f=(inf,t,p)=>V.vForm(V.vVerb(inf),t,p);
  assert.equal(f('ser','pres',0),'soy'); assert.equal(f('ir','impf',3),'íbamos'); assert.equal(f('tener','fut',4),'tendréis');
  assert.equal(f('hacer','pret',2),'hizo'); assert.equal(f('decir','cond',5),'dirían'); assert.equal(f('poder','sira',3),'pudiéramos');
  assert.equal(f('hacer','pperf',0),'he hecho'); assert.equal(f('ver','plusc',4),'habíais visto'); assert.equal(f('decir','splus',1),'hubieras dicho');
  assert.equal(f('ir','prog',0),'estoy yendo'); assert.equal(f('ser','impn',1),'no seas'); assert.equal(f('hacer','imp',1),'haz'); assert.equal(f('ir','imp',4),'id');
});

test('what is irregular is told apart from stem and spelling changes',()=>{
  const k=(inf,t,p)=>{ const v=V.vVerb(inf); return V.vKind(V.vConj(v)[t][p],V.vRegConj(v)[t][p]); };
  assert.equal(k('tener','pres',1),'stem');   // tienes: e → ie
  assert.equal(k('poder','pres',0),'stem');   // puedo: o → ue
  assert.equal(k('decir','pres',1),'stem');   // dices: e → i
  assert.equal(k('tener','pres',0),'irr');    // tengo
  assert.equal(k('ver','pret',2),'spell');    // vio: no accent on one syllable
  assert.equal(k('dar','pres',4),'spell');    // dais
  assert.equal(k('estar','pres',1),'irr');    // estás: the stress moves
  assert.equal(k('tener','pres',3),'');       // tenemos is regular
  const v=V.vVerb('tener'); assert.equal(V.vMark(V.vConj(v).pres[1],V.vRegConj(v).pres[1]),'t<mark class="v-stem">i</mark>enes');
  assert.equal(V.vLevel(V.vVerb('ser')),3);
  // letters only dropped: nothing of the form is coloured, a caret marks the gap
  const m=inf=>{ const v=V.vVerb(inf); return x=>V.vMark(V.vConj(v)[x[0]][x[1]],V.vRegConj(v)[x[0]][x[1]]); };
  assert.equal(m('decir')(['cond',4]),'d<mark class="v-irr v-gap" title="«ec» dropped" aria-label="«ec» dropped"></mark>iríais');
  assert.equal(m('querer')(['fut',0]).replace(/<mark[^>]*><\/mark>/,'|'),'quer|ré');
});

test('stars: a verb that only changes its spelling has one, whatever the number of forms',()=>{
  const W=new Function('esc',src.slice(a,b)+';return {vUseLang,V_LANGS,vConj,vRegConj,vLevel,vKind};')(esc);
  const lv=(l,list)=>{ W.vUseLang(l); return list.map(i=>W.vLevel(W.V_LANGS[l].verbs.find(v=>v.inf===i))); };
  assert.deepEqual(lv('es',['hablar','buscar','armonizar','escribir','absolver','atenuar','tener']),[0,1,1,1,2,2,3]);
  assert.deepEqual(lv('fr',['parler','charger','appeler','préférer','venir','absoudre']),[0,1,1,1,3,3]);
  assert.deepEqual(lv('ca',['parlar','buscar','canviar','crear','reduir','menjar','començar','desmaiar','tenir']),[0,1,1,1,1,1,1,1,3]);
});

test('the building blocks of every form spell the form, and every form has a rule to read',()=>{
  const c=src.indexOf('/* ---------- progress ---------- */');
  const W=new Function('esc',src.slice(a,c)+';return {VERBS,V_TENSES,vForm,vFormTokens,vRules,vBuild,vPersonsOf};')(esc);
  for(const v of W.VERBS) for(const t of W.V_TENSES) for(const p of W.vPersonsOf(t.id)){
    const T=W.vFormTokens(v,t.id,p), built=T.filter(x=>!x.op&&x.c!=='cut').map(x=>x.t.includes('→')?x.t.split('→')[1]:x.t).join('');
    assert.equal(built,W.vForm(v,t.id,p).replace(/ /g,''),`${v.inf} ${t.id} ${p}`);
    assert.ok(W.vBuild(v,t.id,p).notes.length+W.vRules(v,t.id,p).length>0,`${v.inf} ${t.id} ${p} has nothing to read`);
  }
  const tok=(inf,t,p)=>W.vFormTokens(W.VERBS.find(v=>v.inf===inf),t,p).map(x=>x.op||x.t).join(' ');
  assert.equal(tok('ser','pres',0),'s − er + o + y');
  assert.equal(tok('ser','pres',1),'er + es');
  assert.equal(tok('ser','pres',5),'s − er + e→o + n');
  assert.equal(tok('tener','pres',1),'t + e→ie + n − er + es');
  assert.equal(tok('tener','pres',0),'ten − er + g + o');
  assert.equal(tok('tener','pret',0),'t + en→uv − er + í→e');
  assert.equal(tok('hacer','fut',5),'ha − ce + r + án');
  assert.equal(tok('hacer','pperf',0),'he + h + ac→ech − er + ido→o');
  assert.equal(tok('hacer','imp',1),'ha + c→z − er − e');
});

test('French and Catalan: every form exists, its building blocks spell it, and it has something to read',()=>{
  const c=src.indexOf('/* ---------- progress ---------- */');
  const W=new Function('esc',src.slice(a,c)+';return {vUseLang,V_LANGS,vForm,vFormTokens,vRules,vBuild,vPersonsOf};')(esc);
  for(const lang of ['es','fr','ca']){
    W.vUseLang(lang); const L=W.V_LANGS[lang]; assert.equal(L.verbs.length,1800,lang);
    for(const v of L.verbs) for(const t of L.tenses) for(const p of W.vPersonsOf(t.id)){
      const f=W.vForm(v,t.id,p); if(f==null){ assert.ok(['pouvoir','haver'].includes(v.inf)&&t.id==='imp',`${lang} ${v.inf} ${t.id} ${p} missing`); continue; }
      assert.ok(!/undefined|null/.test(f),`${lang} ${v.inf} ${t.id} ${p}: ${f}`);
      const built=W.vFormTokens(v,t.id,p).filter(x=>!x.op&&x.c!=='cut').map(x=>x.t.includes('→')?x.t.split('→')[1]:x.t).join('');
      assert.equal(built,f.replace(/ /g,''),`${lang} ${v.inf} ${t.id} ${p}`);
      assert.ok(W.vBuild(v,t.id,p).notes.length+W.vRules(v,t.id,p).length>0,`${lang} ${v.inf} ${t.id} ${p} has nothing to read`);
    }
  }
  W.vUseLang('fr'); const fr=inf=>W.V_LANGS.fr.verbs.find(v=>v.inf===inf);
  assert.equal(W.vForm(fr('aller'),'pc',3),'sommes allés'); assert.equal(W.vForm(fr('faire'),'pc',0),'ai fait'); assert.equal(W.vForm(fr('venir'),'fut',5),'viendront');
  W.vUseLang('ca'); const ca=inf=>W.V_LANGS.ca.verbs.find(v=>v.inf===inf);
  assert.equal(W.vForm(ca('fer'),'perif',0),'vaig fer'); assert.equal(W.vForm(ca('tenir'),'spres',0),'tingui'); assert.equal(W.vForm(ca('dir'),'perf',3),'hem dit');
  W.vUseLang('es');
});

test('je loses its e before a vowel or a silent h, not before an aspirated h',()=>{
  const line=src.match(/^const vSayForm=.*$/m)[0], say=new Function('VL',line+';return vSayForm;')('fr');
  assert.deepEqual(['ai','habite','hérite','humilie','hâte','hausse','hais','haïsse','heurte','hale','harcèle','hallucine','hurle','hennis','halète','hue','humanise','congèle'].map(f=>say('je',f)),
    ['j’ai','j’habite','j’hérite','j’humilie','je hâte','je hausse','je hais','je haïsse','je heurte','je hale','je harcèle','j’hallucine','je hurle','je hennis','je halète','je hue','j’humanise','je congèle']);
});
test('what the last full check against Wiktionary put right',()=>{
  const W=new Function('esc',src.slice(a,b)+';return {vUseLang,vForm,vVerb,tenses:()=>V_TENSES};')(esc);
  assert.equal(W.vForm(W.vVerb('llover'),'imp',4),'lloved');
  W.vUseLang('fr'); const perf=W.tenses().find(t=>t.aux==='pres'&&t.with==='part').id;
  assert.deepEqual(['retomber','remonter','tomber','sauter'].map(v=>W.vForm(W.vVerb(v),perf,0).split(' ')[0]),['suis','suis','suis','ai']);
});
