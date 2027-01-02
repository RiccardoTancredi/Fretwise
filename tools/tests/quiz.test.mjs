import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const src = await readFile(new URL('../../src/app.html', import.meta.url), 'utf8');
const data = JSON.parse(await readFile(new URL('../../data/es-quiz.json', import.meta.url), 'utf8'));
const part = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const verbs = new Function('esc', part('const V_ES_END={', 'function vFormHtml(') + ';vUseLang("es");return {VERBS,vForm};')(x => x);
const why = new Function(part('const QZ_WHY={', '// the sheets behind the book') + 'return QZ_WHY;')();
const { qzTwins } = new Function(part('/* ---------- start of look-alike verbs', '/* ---------- end of look-alike verbs') + 'return {qzTwins};')();
const { qzChoose } = new Function(part('/* ---------- start of quiz rounds', '/* ---------- end of quiz rounds') + 'return {qzChoose};')();

test('every sentence has one gap, an author, a translation and a reason the guide explains', () => {
  for (const [g, rows] of [['por', data.por], ['ser', data.ser], ['sub', data.sub]]) {
    assert.ok(rows.length > 400, g); assert.equal(new Set(rows.map(r => r[0])).size, rows.length, g);
    for (const r of rows) {
      const [id, s, a] = r, [w, en, by, eb] = r.slice(-4);
      assert.ok(Number.isSafeInteger(id) && s.split('_').length === 2 && en && data.who[by] && data.who[eb], s);
      const side = g === 'por' ? a.toLowerCase() : g === 'ser' ? (/^est/i.test(a) ? 'estar' : 'ser') : /[A-Z]/.test(w) ? 'ind' : 'subj';
      assert.ok(why[side] && why[side][w], `${side} ${w}: ${s}`);
      if (g !== 'por') assert.notEqual(a.toLowerCase(), r[3].toLowerCase(), s);
      else assert.match(a, /^(por|para)$/i);
    }
  }
});

test('the two options of the subjunctive are forms of one verb, for the same person, in the right moods', () => {
  const sub = ['spres', 'sira', 'sise'], ind = ['pres', 'impf'], at = {};
  for (const v of verbs.VERBS) for (const [m, ts] of [['s', sub], ['i', ind]]) for (const t of ts) for (let p = 0; p < 6; p++) { const f = verbs.vForm(v, t, p); if (f) (at[m + f] ||= []).push(v.inf + '|' + p); }
  for (const r of data.sub) {
    const isSub = !/[A-Z]/.test(r[4]), a = at[(isSub ? 's' : 'i') + r[2].toLowerCase()] || [], b = new Set(at[(isSub ? 'i' : 's') + r[3].toLowerCase()] || []);
    assert.ok(a.some(x => b.has(x)), `${r[2]} / ${r[3]}: ${r[1]}`);
  }
});

test('look-alike verbs differ by one letter and never share a meaning', () => {
  const tw = qzTwins(verbs.VERBS), it = Object.fromEntries(verbs.VERBS.map(v => [v.inf, v.it]));
  assert.ok(Object.keys(tw).length > 500); assert.ok(tw.pagar[0].includes('pegar'));
  for (const [v, [a, b]] of Object.entries(tw)) { assert.ok(a.length && a.length + b.length >= 2 && !a.includes(v) && !b.includes(v)); for (const x of [...a, ...b]) assert.notEqual(it[x], it[v]); }
});

test('a round asks what is due first, then new ones from both sides, then practice', () => {
  const qs = {}; for (let i = 0; i < 40; i++) qs['k' + i] = { side: i < 30 ? 'a' : 'b' };
  const prog = { k0: { due: 5, b: 1 }, k1: { due: 3, b: 1 }, k2: { due: 99, b: 2 } }, id = a => a;
  const r = qzChoose(qs, k => prog[k], 10, 10, id);
  assert.deepEqual(r.slice(0, 2), ['k1', 'k0']); assert.equal(r.length, 10); assert.equal(r.slice(2).filter(k => qs[k].side === 'b').length, 4); assert.ok(!r.includes('k2'));
  const few = qzChoose({ k0: { side: '' }, k2: { side: '' } }, k => prog[k], 10, 10, id); assert.deepEqual(few, ['k0', 'k2']);
});

test('nouns have a gender and a meaning, once each', () => {
  assert.equal(new Set(data.gen.map(r => r[0])).size, data.gen.length);
  for (const [n, g, it] of data.gen) assert.ok(n && /^[mf]$/.test(g) && /^(il |lo |la |l.|i |gli |le )/.test(it), n);
});

test('the history joins two devices, keeps the latest of each game and shows the answers given before it existed', () => {
  const { qzJoin, qzHist } = new Function(part('/* ---------- start of quiz history', '/* ---------- end of quiz history') + 'return {qzJoin,qzHist};')();
  const a = [['por|1', 10, 1], ['rim|pagar', 30, 0, 'pegar']], b = [['por|1', 10, 1], ['por|1', 20, 0]];
  const both = qzJoin(a, b); assert.deepEqual(both, qzJoin(b, a)); assert.deepEqual(both.map(x => x[1]), [10, 20, 30]); assert.deepEqual(qzJoin(a, undefined), a);
  const many = []; for (let i = 1; i <= 900; i++) many.push(['por|' + i, 100 + i, 1]);
  const kept = qzJoin(both, many); assert.equal(kept.filter(x => x[0].startsWith('por|')).length, 400); assert.equal(kept.at(-1)[1], 1000); assert.ok(kept.some(x => x[0] === 'rim|pagar'), 'one game never pushes out another');
  const p = { 'por|1': { last: 20, r: 0 }, 'por|7': { last: 15, r: 1 }, 'ser|9': { last: 99, r: 1 } };
  assert.deepEqual(qzHist(both, p, 'por'), [{ k: '1', t: 20, ok: false, pick: '' }, { k: '7', t: 15, ok: true, pick: '' }, { k: '1', t: 10, ok: true, pick: '' }]);
  assert.equal(qzHist(both, p, 'rim')[0].pick, 'pegar');
});
