import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const src = await readFile(new URL('../../src/app.html', import.meta.url), 'utf8');
const data = JSON.parse(await readFile(new URL('../../data/scores.json', import.meta.url), 'utf8'));
const part = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const E = new Function(part("const RM_LET='CDEFGAB'", 'const rmNm=') + part('const rmMidi=', 'const rmStep=')
  + part('/* ---------- start of score engine', '/* ---------- end of score engine') + 'return {skPhrase,skJudge,skDone,skNext,skCount,skMerge,SK_VAL,SK_STEPS,rmMidi};')();
const all = data.pieces.flatMap(p => p.ph.map((_, i) => [p, i, E.skPhrase(p, i)]));

test('every score has a level, a typesetter and an open licence', () => {
  assert.ok(data.pieces.length >= 20 && all.length >= 70);
  assert.equal(new Set(data.pieces.map(p => p.id)).size, data.pieces.length);
  for (const p of data.pieces) { assert.ok(p.lv >= 1 && p.lv <= 5 && p.title && p.by && p.who && p.path, p.id); assert.ok(['CC0', 'CC BY-SA 4.0'].includes(p.lic), p.id); }
  for (let lv = 1; lv <= 5; lv++) assert.ok(data.pieces.some(p => p.lv === lv));
});

test('both hands of a phrase are equally long, and every written note is a real note value inside its bar', () => {
  for (const [p, i, ph] of all) {
    assert.equal(ph.R.len, ph.L.len, p.id + i);
    for (const h of ['R', 'L']) {
      assert.ok(ph[h].on.length, p.id + i + h); let t = 0;
      for (const e of ph[h].ev) { assert.equal(e.t, t); t += e.d; assert.ok(e.full || E.SK_VAL[e.d], `${p.id} ${e.d}`);
        assert.ok(e.t >= p.pick + e.bar * ph.m.bar && e.t + e.d <= p.pick + (e.bar + 1) * ph.m.bar, `${p.id}${i} crosses a bar line`); }
      // the written pieces of a note add up to its length, tied but for the last
      ph[h].on.forEach((n, k) => { const ps = ph[h].ev.filter(e => e.n === k); assert.equal(ps.reduce((a, e) => a + e.d, 0), n.d); assert.deepEqual(ps.map(e => e.tie), ps.map((_, j) => j < ps.length - 1)); });
    }
  }
});

const exp = (ph, spt, keys) => ['R', 'L'].flatMap(h => ph[h].on.flatMap(n => keys ? n.ps.map(p => ({ t: n.t * spt, k: E.rmMidi(p) })) : [{ t: n.t * spt, k: h }])).sort((a, b) => a.t - b.t);

test('played as written, with a steady delay, every phrase gets 100%', () => {
  for (const [p, i, ph] of all) for (const keys of [true, false]) for (const off of [0, 90, -60]) {
    const x = exp(ph, 30, keys), j = E.skJudge(x, x.map(e => ({ t: e.t + off, k: e.k })), ph.m.beat * 30, keys);
    assert.equal(j.pct, 100, `${p.id} ${i} ${off} ${j.st.filter(s => s !== 'ok').length}`); assert.ok(Math.abs(j.off - off) < 3);
  }
});

test('mistakes are told apart: wrong key, late, missed, extra; silence and random presses get nothing', () => {
  const ph = E.skPhrase(data.pieces.find(p => p.id === 'ode'), 0), x = exp(ph, 30, true).filter((e, i, a) => ph.R.on.some(n => n.t * 30 === e.t && E.rmMidi(n.ps[0]) === e.k)), play = f => E.skJudge(x, f(x.map(e => ({ ...e }))), 720, true);
  const first = (f, s) => { const j = play(f); assert.equal(j.st[3], s); assert.equal(j.ok, x.length - 1); };
  first(t => { t[3].k += 1; return t; }, 'wrong'); first(t => { t[3].t += 220; return t; }, 'late'); first(t => { t[3].t -= 220; return t; }, 'early'); first(t => t.filter((_, i) => i !== 3), 'missed');
  const j = play(t => t.concat({ t: x[3].t + 360, k: 40 })); assert.equal(j.extra, 1); assert.ok(j.pct < 100);
  assert.equal(play(() => []).pct, 0); assert.ok(play(t => t.map(e => ({ t: e.t, k: e.k + 2 }))).pct < 35);
  // tapping everything twice, or at twice the speed, doesn't pass
  assert.ok(play(t => t.concat(t.map(e => ({ t: e.t + 250, k: e.k })))).pct < 60); assert.ok(play(t => t.map(e => ({ t: e.t / 2, k: e.k }))).pct < 60);
});

test('the steps of a phrase, in order; playing it on a real piano passes them', () => {
  const s = {}; E.SK_STEPS.forEach((k, i) => { assert.equal(E.skNext(s), k); s[k] = 89; assert.equal(E.skNext(s), k); s[k] = 90; assert.equal(E.skCount(s), i + 1); });
  assert.equal(E.skNext(s), null); assert.equal(E.skNext({ Rp: 100 }), 'Lr'); assert.equal(E.skNext({ Bp: 100 }), null); assert.equal(E.skNext({ Bp: 0 }), 'Rr'); assert.equal(E.skNext({ Rt: 93 }), 'Lr'); assert.equal(E.skCount({ Bt: 90 }), 8); assert.equal(E.skNext({ Br: 95 }), 'Rr');
  assert.deepEqual(E.skMerge({ Rr: 90, Rn: 40 }, { Rr: 70, Rn: 95 }), { Rr: 90, Rn: 95 });
});
