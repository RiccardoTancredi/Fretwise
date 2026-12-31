import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const code = await readFile(new URL('../../web/native.js', import.meta.url), 'utf8');
const tick = () => new Promise(r => setImmediate(r));

// the page with a stand-in for the phone: `phone` answers each question
function page(phone) {
  const asked = [], events = {};
  const port = { postMessage(t) { const m = JSON.parse(t); asked.push(m); const a = phone(m); if (a && m.id) queueMicrotask(() => port.onmessage({ data: JSON.stringify({ id: m.id, ...a }) })); } };
  const window = phone ? { FretwiseNative: port, FretwiseNight: false, nights: 0, dispatchEvent(e) { if (e.type === 'fwnight') this.nights++; } } : {};
  const body = { bg: 'rgb(237, 240, 243)' };
  const home = {}, document = { body, documentElement: {}, hidden: false, querySelector: () => null, getElementById: id => id === 'home' ? home : null, addEventListener: (k, f) => { events[k] = f; } };
  const watch = new Map(), later = [];
  vm.runInNewContext(code, { window, document, Event, getComputedStyle: () => ({ backgroundColor: body.bg }), matchMedia: () => ({ addEventListener() {} }), requestAnimationFrame: f => f(), setTimeout: f => later.push(f), clearTimeout: () => { later.length = 0; }, MutationObserver: class { constructor(f) { this.f = f; } observe(el) { watch.set(el, this.f); } } });
  return { window, asked, events, body, document, theme: () => watch.get(document.documentElement)(), homeChanged: () => watch.get(home)(), rest: () => later.splice(0).forEach(f => f()), send: m => port.onmessage({ data: JSON.stringify(m) }) };
}
const phone = m => m.do === 'hello' ? { version: '1.0.7', reminders: true }
  : m.do === 'voices' ? { voices: [{ id: 'es-es-x-a', lang: 'es-ES', country: 'Spain' }, { id: 'es-es-x-b', lang: 'es-ES', country: 'Spain' }, { id: 'fr-fr-x-a', lang: 'fr-FR', country: 'France' }] }
  : m.do === 'signIn' ? { error: 'cancelled' } : null;

test('in a browser the file changes nothing', () => assert.deepEqual(Object.keys(page(null).window), []));

test('answers reach their question and errors are errors', async () => {
  const p = page(phone); await tick();
  assert.equal(p.window.fwNative.version, '1.0.7'); assert.equal(p.window.fwNative.reminders, true);
  await assert.rejects(p.window.fwNative.ask('signIn'), { message: 'cancelled' });
});

test('the phone’s voices look like the browser’s, with readable names', async () => {
  const p = page(phone); let changed = 0; p.window.speechSynthesis.addEventListener('voiceschanged', () => changed++); await tick();
  assert.equal(changed, 1);
  assert.deepEqual([...p.window.speechSynthesis.getVoices()].map(v => v.name), ['Spain 1', 'Spain 2', 'France 1']);
});

test('a phrase cut short by the next one does not end the next one', async () => {
  const p = page(phone), S = p.window.speechSynthesis, ended = []; await tick();
  for (const t of ['uno', 'dos']) { const u = new p.window.SpeechSynthesisUtterance(t); u.lang = 'es-ES'; u.rate = .9; u.voice = S.getVoices()[1]; u.onend = () => ended.push(t); S.speak(u); }
  const said = p.asked.filter(m => m.do === 'say');
  assert.deepEqual(said.map(m => [m.text, m.voice, m.rate]), [['uno', 'es-es-x-b', .9], ['dos', 'es-es-x-b', .9]]);
  p.send({ event: 'said', said: said[0].said }); assert.equal(S.speaking, true);
  p.send({ event: 'said', said: said[1].said }); assert.equal(S.speaking, false); assert.deepEqual(ended, ['dos']);
});

test('the phone’s dark mode reaches the page, once per change', async () => {
  const p = page(phone); assert.equal(p.window.fwNative.dark, false); await tick();
  p.send({ event: 'night', dark: true }); p.send({ event: 'night', dark: true });
  assert.equal(p.window.fwNative.dark, true); assert.equal(p.window.nights, 1);
});

test('the app hears when the home screen is drawn, and when it can keep its picture', () => {
  const p = page(phone), told = () => p.asked.filter(m => m.do === 'home' || m.do === 'picture').map(m => m.do + (m.until || ''));
  p.events.DOMContentLoaded(); p.rest(); assert.deepEqual(told(), []);
  let at = true; p.window.fretwiseApp = { atHome: () => at, lookUntil: () => 5 };
  p.homeChanged(); p.homeChanged(); assert.deepEqual(told(), ['home']);
  p.rest(); assert.deepEqual(told(), ['home', 'picture5']);
  p.homeChanged(); at = false; p.rest(); p.homeChanged(); p.rest(); assert.deepEqual(told(), ['home', 'picture5']);
  at = true; p.window.scrollY = 90; p.homeChanged(); p.rest(); assert.equal(told().length, 2);
  p.window.scrollY = 0; p.document.querySelector = () => ({}); p.homeChanged(); p.rest(); assert.equal(told().length, 2);
});

test('the phone’s bars follow the page, once per change', () => {
  const p = page(phone), looks = () => p.asked.filter(m => m.do === 'look').map(m => [m.background, m.dark]);
  p.events.DOMContentLoaded(); p.theme(); p.body.bg = 'rgb(16, 21, 27)'; p.theme();
  assert.deepEqual(looks(), [['#edf0f3', false], ['#10151b', true]]);
});
