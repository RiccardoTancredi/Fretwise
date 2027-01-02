import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const storageCode = await readFile(new URL('../../web/account-storage.js', import.meta.url), 'utf8');
const platformCode = await readFile(new URL('../../web/platform.js', import.meta.url), 'utf8');
const keys = ['fretwise.v1', 'fretwise.v1.runs', 'fretwise.chess', 'fretwise.words.settings', 'fretwise.words.data', 'fretwise.words.progress', 'fretwise.activity', 'fretwise.device', 'fretwise.paintings', 'fretwise.pushToken', 'fretwise.pushEnabled'];
function backend() {
  const data = new Map();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
}
function factory() { const window = {}; vm.runInNewContext(storageCode, { window }); return window.FretwiseAccountStorage.create; }

test('all local stores separate owner, recipient and guest, and restore the same account', () => {
  const create = factory(), disk = backend();
  for (const key of keys) disk.setItem(key, 'unowned legacy data');
  const owner = create('owner', disk), friend = create('friend', disk), guest = create(null, disk);
  for (const key of keys) {
    assert.equal(owner.getItem(key), null); assert.equal(friend.getItem(key), null);
    owner.setItem(key, 'owner value'); friend.setItem(key, 'friend value'); guest.setItem(key, 'guest value');
    assert.equal(create('owner', disk).getItem(key), 'owner value');
    assert.equal(friend.getItem(key), 'friend value'); assert.equal(guest.getItem(key), 'guest value');
    assert.equal(disk.getItem(key), 'unowned legacy data');
  }
  owner.deactivate(); owner.setItem(keys[0], 'late callback'); owner.removeItem(keys[1]);
  assert.equal(create('owner', disk).getItem(keys[0]), 'owner value');
  assert.equal(create('owner', disk).getItem(keys[1]), 'owner value');
});

test('blocked browser storage remains usable in memory without touching another scope', () => {
  const store = factory()('owner', undefined);
  store.setItem('progress', 'saved'); assert.equal(store.getItem('progress'), 'saved');
  store.removeItem('progress'); assert.equal(store.getItem('progress'), null);
});

async function platform(initialUid = 'owner', waitForAuth = Promise.resolve(), options = {}) {
  const disk = backend(), writes = [], listeners = [], removed = [], foreground = [], notifications = [], signedIn = [];
  if(options.legacy) disk.setItem('fretwise.pushToken',options.legacy);
  if(options.last!==undefined) disk.setItem('fretwise.session',JSON.stringify({uid:options.last}));
  const seed=factory()(initialUid,disk);
  for(const [key,value] of Object.entries(options.local||{})) seed.setItem(key,value);
  let changeAuth, reloads = 0, resolveRead;
  let reads = Promise.resolve({ exists: () => true, data: () => options.push||{ p: {} } });
  const auth = { currentUser: initialUid ? { uid: initialUid } : null, authStateReady: () => waitForAuth };
  const D = {
    initializeFirestore: () => ({}), persistentLocalCache: () => ({}), persistentMultipleTabManager: () => ({}),
    doc: (_, ...parts) => parts.join('/'), collection: (_, ...parts) => parts.join('/'),
    setDoc: async (path, value) => { if(options.failSave&&path.endsWith('/push')) throw new Error('offline'); writes.push({ path, value }); },
    getDoc: () => reads,
    FieldPath: class { constructor(...parts){ this.parts=parts; } }, deleteField: () => null,
    updateDoc: async (path, field) => { removed.push({path,token:field.parts[1]}); },
    getDocs: async () => ({ empty: true }),
    onSnapshot: (path, cb) => { listeners.push(cb); return () => {}; }
  };
  const U = {
    getAuth: () => { if (options.native) throw new Error('the app needs no sign-in window'); return auth; }, initializeAuth: () => auth, getRedirectResult: async () => null,
    onAuthStateChanged: (_, cb) => { changeAuth = cb; queueMicrotask(() => cb(auth.currentUser)); },
    GoogleAuthProvider: { credential: t => 'google:' + t }, signInWithCredential: async (_, c) => { signedIn.push(c); },
    signOut: async () => { auth.currentUser = null; changeAuth(null); }
  };
  const document = { documentElement: {}, head: { appendChild() {} }, createElement: () => ({}), getElementById: () => null, addEventListener() {} };
  const M={isSupported:async()=>true,getMessaging:()=>({}),getToken:async()=>options.token||'current',onMessage:(_,cb)=>foreground.push(cb)};
  const context = { document, navigator: {userAgent:'test browser'}, location: { reload: () => reloads++ }, console, setTimeout, Intl,
    FIREBASE_CONFIG: { apiKey: 'configured', projectId: 'fixture', vapidKey:'public fixture' }, localStorage: disk, addEventListener() {},
    loadSDK: async name => name === 'firebase-app.js' ? { initializeApp: () => ({}) } : name === 'firebase-auth.js' ? U : name === 'firebase-messaging.js' ? M : D };
  if(options.pushSupport){
    context.Notification={permission:'granted'}; context.PushManager=function(){};
    context.navigator.serviceWorker={addEventListener(){},ready:Promise.resolve({showNotification:async(title,config)=>notifications.push({title,config})})};
  }
  if(options.worker) options.worker(context);
  if(options.native){ const told=[], plans=[]; context.setInterval=()=>0; context.fwNative={version:'1.0.7',reminders:true,told,plans,tell:(w,m)=>{ told.push(w); if(m&&m.plan) plans.push(m.plan); },ask:async w=>{ told.push(w); const a=options.native[w]; if(a instanceof Error) throw a; return a||{}; }}; }
  context.window = context; context.self = context;
  vm.createContext(context); vm.runInContext(storageCode, context);
  // Replace SDK transport and expose private push functions inside this test VM only.
  const code=platformCode.replace(/import\(SDK\+'([^']+)'\)/g,"loadSDK('$1')")
    .replace(/\}\)\(\);\s*$/, "window.testPush={refreshToken,removeToken,enablePush,signOut};})();");
  vm.runInContext(code, context);
  return { context, disk, signedIn, writes, listeners, removed, foreground, notifications, get reloads() { return reloads; },
    async ready() { await context.fretwiseReady; await new Promise(r => setImmediate(r)); },
    switchTo(uid) { auth.currentUser = uid ? { uid } : null; changeAuth(auth.currentUser); },
    deferRead() { reads = new Promise(r => { resolveRead = r; }); return () => resolveRead({ exists: () => true, data: () => ({ private: true }) }); }
  };
}

test('a save says whether the browser kept it', () => {
  const create = factory(), disk = backend(), store = create('owner', disk);
  assert.equal(store.setItem(keys[0], 'kept'), true);
  disk.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.equal(store.setItem(keys[0], 'only in memory'), false); assert.equal(store.getItem(keys[0]), 'only in memory');
});

test('identity resolves before local state becomes available', async () => {
  let settle; const p = await platform('owner', new Promise(r => { settle = r; }));
  assert.equal(p.context.fretwiseStorage, undefined);
  settle(); await p.ready();
  assert.ok(p.context.fretwiseStorage);
  assert.equal(await (await p.context.claude.use('user')).id(), 'owner');
});

test('the last visit’s account opens at once, before Google answers', async () => {
  let settle; const p = await platform('owner', new Promise(r => { settle = r; }), { last: 'owner', local: { progress: 'saved' } });
  await p.context.fretwiseReady;
  assert.equal(p.context.fretwiseStorage.getItem('progress'), 'saved');
  assert.equal(p.context.fretwiseWordsSource.signedIn(), true);
  let asked = false; const db = p.context.claude.use('db').then(d => { asked = true; return d; });
  await new Promise(r => setImmediate(r)); assert.equal(asked, false); assert.equal(p.writes.length, 0);
  settle(); assert.ok(await db); await p.ready();
  assert.equal(p.reloads, 0); assert.ok(p.writes.length);
});

for (const [last, now] of [['owner', 'friend'], ['owner', null], [null, 'owner']]) test(`a page opened as ${last} reloads when the account turns out to be ${now}`, async () => {
  const p = await platform(now, Promise.resolve(), { last }); await p.ready();
  assert.equal(p.reloads, 1); assert.equal(p.writes.length, 0);
  assert.equal(p.context.fretwiseStorage.getItem('progress'), null);
  assert.equal(await p.context.claude.use('db'), null);
  assert.deepEqual(JSON.parse(p.disk.getItem('fretwise.session')), { uid: now });
});

for (const next of ['friend', null]) test(`account transition to ${next} blocks old reads, writes and listeners before reload`, async () => {
  const p = await platform(); await p.ready();
  const db = await p.context.claude.use('db');
  assert.throws(() => db.doc('data/users/friend/words'), e => e.code === 'not_granted');
  const ref = db.doc('data/users/owner/words');
  await ref.set({ p: { owner: true } });
  let snapshots = 0; ref.onSnapshot(() => snapshots++);
  const finishRead = p.deferRead(), pending = ref.get();
  p.context.fretwiseStorage.setItem('progress', 'owner');
  p.switchTo(next);
  finishRead(); await assert.rejects(pending, e => e.code === 'signed_out');
  await assert.rejects(ref.set({ p: { leaked: true } }), e => e.code === 'signed_out');
  p.listeners[0]({ metadata: {}, exists: () => true, data: () => ({}) });
  assert.equal(snapshots, 0); assert.equal(p.reloads, 1);
  assert.equal(p.context.document.documentElement.inert, true);
  assert.equal(await p.context.claude.use('db'), null);
  assert.equal(p.writes.filter(w => w.path.includes('/state/')).length, 1);
});

test('signing in from a guest page reloads before connecting any progress', async () => {
  const p = await platform(null); await p.ready();
  p.context.fretwiseStorage.setItem('progress', 'guest');
  p.switchTo('friend');
  assert.equal(p.reloads, 1); assert.equal(p.writes.length, 0);
});

test('legacy reminder consent renews an expired token only for the original account', async () => {
  const options={pushSupport:true,legacy:'expired',push:{tokens:{expired:{t:1}},hour:20,items:{words:true}},token:'renewed'};
  const owner=await platform('owner',Promise.resolve(),options); await owner.ready();
  assert.equal(owner.context.fretwiseStorage.getItem('fretwise.pushToken'),'renewed');
  assert.equal(owner.context.fretwiseStorage.getItem('fretwise.pushEnabled'),'1');
  assert.deepEqual(owner.removed,[{path:'users/owner/state/push',token:'expired'}]);
  assert.equal(owner.writes.find(w=>w.path.endsWith('/push')).value.hour,20);
  const friend=await platform('friend',Promise.resolve(),{...options,push:{tokens:{}}}); await friend.ready();
  assert.equal(friend.context.fretwiseStorage.getItem('fretwise.pushToken'),null);
  assert.equal(friend.writes.filter(w=>w.path.endsWith('/push')).length,0);
});

test('an opted-in account recovers a token removed by FCM, without changing another account', async () => {
  for(const uid of ['owner','friend']){
    const p=await platform(uid,Promise.resolve(),{pushSupport:true,local:{'fretwise.pushEnabled':'1'},push:{tokens:{}},token:uid+'-new'}); await p.ready();
    assert.equal(p.writes.find(w=>w.path.endsWith('/push')).path,`users/${uid}/state/push`);
    assert.equal(p.context.fretwiseStorage.getItem('fretwise.pushToken'),uid+'-new');
  }
});

test('foreground delivery shows a notification for each signed-in account, only once per message', async () => {
  for(const uid of ['owner','friend']){
    const p=await platform(uid,Promise.resolve(),{pushSupport:true,local:{'fretwise.pushEnabled':'1'}}); await p.ready();
    await p.context.testPush.refreshToken();
    assert.equal(p.foreground.length,1);
    await p.foreground[0]({data:{title:'Practice?',body:'Words',url:'./'}});
    assert.equal(p.notifications.length,1); assert.equal(p.notifications[0].config.body,'Words');
    p.switchTo(uid==='owner'?'friend':'owner');
    await p.foreground[0]({data:{title:'Late message'}});
    assert.equal(p.notifications.length,1);
  }
});

test('explicitly disabled reminders remain disabled and a failed renewal preserves the previous token', async () => {
  const off=await platform('owner',Promise.resolve(),{pushSupport:true,legacy:'old',push:{tokens:{old:{}}},local:{'fretwise.pushEnabled':'0'}}); await off.ready();
  assert.equal(off.writes.filter(w=>w.path.endsWith('/push')).length,0);
  const failed=await platform('owner',Promise.resolve(),{pushSupport:true,token:'new',failSave:true,local:{'fretwise.pushToken':'old','fretwise.pushEnabled':'1'}}); await failed.ready();
  assert.equal(failed.context.fretwiseStorage.getItem('fretwise.pushToken'),'old');
  assert.equal(failed.removed.length,0);
});

test('in the Android app sign-in uses the phone’s account window, and closing it is not an error', async () => {
  const p = await platform(null, Promise.resolve(), { native: { signIn: { idToken: 'abc' } } }); await p.ready();
  await p.context.fretwiseWordsSource.signIn(); assert.deepEqual(p.signedIn, ['google:abc']);
  const closed = await platform(null, Promise.resolve(), { native: { signIn: new Error('cancelled') } }); await closed.ready();
  await closed.context.fretwiseWordsSource.signIn(); assert.deepEqual(closed.signedIn, []);
});

test('in the Android app the phone rings the reminder: it gets the plan once reminders are on, and stops at sign-out', async () => {
  const p = await platform('owner', Promise.resolve(), { pushSupport: true, native: {}, push: { hour: 20, items: { guitar: true, chess: false, words: true } } }); await p.ready();
  p.context.FW_FULL = true;
  p.context.fretwiseApp = { reconnect() {}, refreshWords: async () => {}, wordsChanged() {}, dayKey: t => new Date(t).toISOString().slice(0, 10), today: () => ({ day: 'today', done: k => k === 'guitar' ? 1 : 3, goal: k => k === 'guitar' ? 1 : 10 }), wordsDue: () => 4 };
  assert.deepEqual(p.context.fwNative.plans, []);
  await p.context.testPush.enablePush();
  assert.ok(p.context.fwNative.told.includes('allowReminders'));
  const plan = JSON.parse(JSON.stringify(p.context.fwNative.plans.at(-1)));
  assert.equal(plan.on, true); assert.equal(plan.hour, 20); assert.equal(plan.day, 'today'); assert.equal(Object.keys(plan.due).length, 7);
  assert.deepEqual(plan.items.filter(x => /Guitar|Words|Chess/.test(x.name)), [{ name: 'Guitar', done: 1, goal: 1 }, { name: 'Words', done: 3, goal: 10 }]);
  assert.equal(p.writes.filter(w => w.path.endsWith('/push')).length, 0);   // no browser address is registered
  await p.context.testPush.signOut();
  assert.equal(p.context.fwNative.plans.at(-1).on, false); assert.ok(p.context.fwNative.told.includes('signOut'));
});

test('a newer version waits while a section is open, and starts on going back to the home screen', async () => {
  let home = true, arrive; const on = {};
  const p = await platform('owner', undefined, { worker(c) {
    c.document.addEventListener = (ev, f) => { (on[ev] = on[ev] || []).push(f); };
    c.navigator.serviceWorker = { controller: {}, addEventListener: (_, f) => { arrive = f; }, ready: new Promise(() => {}) };
  } });
  await p.ready(); p.context.fretwiseApp = { atHome: () => home };
  const tick = () => new Promise(r => setTimeout(r, 5));
  p.context.fretwiseHome(); await tick(); assert.equal(p.reloads, 0, 'nothing new, nothing happens');
  for (const f of on.pointerdown) f();
  home = false; arrive(); await tick(); assert.equal(p.reloads, 0, 'not in the middle of an exercise');
  home = true; p.context.fretwiseHome(); await tick(); assert.equal(p.reloads, 1);
  p.context.fretwiseHome(); await tick(); assert.equal(p.reloads, 1, 'only once');
});
