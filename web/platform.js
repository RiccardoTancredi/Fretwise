/* Fretwise web platform layer.
   Google sign-in, private sync in Firestore, the owner's words, daily reminders, offline install.
   It loads before the app script. The app talks to it the same way it talks to Claude's runtime:
   window.claude.use('db' | 'user') for progress, plus window.fretwiseWordsSource for the words.
   Without a Firebase config everything still works, saved in this browser only. */
(function(){
'use strict';
const CFG=self.FIREBASE_CONFIG||{};
const CONFIGURED=!!(CFG.apiKey&&!/^REPLACE/.test(CFG.apiKey)&&CFG.projectId);
const SDK='https://www.gstatic.com/firebasejs/12.19.0/';
const ALL_ITEMS=[['guitar','Guitar'],['ukulele','Ukulele'],['chess','Chess'],['words','Words'],['paintings','Paintings'],['read','Read music']];
const MUSIC=['guitar','ukulele','read'];
const NATIVE=window.fwNative||null;   // inside the Android app (native.js)
const ITEMS_NOW=()=>window.FW_FULL===true?ALL_ITEMS:ALL_ITEMS.filter(([k])=>MUSIC.includes(k));
window.FW_WEB=true;

// the last look chosen here, before anything is drawn (the app sets it again when it starts)
try{ const l=window.localStorage.getItem('fretwise.look')||(NATIVE&&typeof NATIVE.dark==='boolean'?(NATIVE.dark?'dark':'light'):''); if(l) document.documentElement.dataset.theme=l; }catch(e){}

let F=null, authKnown=!CONFIGURED, sessionUid, active=false, LOCAL, newer=false;   // newer: a later version is on the device, waiting to start
// Whose page this is, as of the last visit: it opens at once with that account's saves on this device, while
// Google checks the account over the network. A different answer reloads the page with the right account.
const SESSION='fretwise.session';
function lastSession(){ try{ const x=JSON.parse(window.localStorage.getItem(SESSION)); return x&&(x.uid===null||typeof x.uid==='string')?x:null; }catch(e){ return null; } }
function keepSession(uid){ try{ window.localStorage.setItem(SESSION,JSON.stringify({uid})); }catch(e){} }
function bindSession(uid){
  sessionUid=uid; active=true;
  let backend; try{ backend=window.localStorage; }catch(e){}
  LOCAL=window.fretwiseStorage=window.FretwiseAccountStorage.create(uid,backend);
}
function changeSession(uid){
  if(!active) return;
  active=false; LOCAL.deactivate(); keepSession(uid);
  document.documentElement.inert=true;
  location.reload();
}
const last=CONFIGURED?lastSession():{uid:null};
if(last) bindSession(last.uid);
const ready=CONFIGURED?init().catch(e=>{ F=null; if(!active) bindSession(null); console.warn('Fretwise: Firebase did not start',e); authKnown=true; renderAcct(); return null; }):Promise.resolve(null);
// the whole app, or only the music sections: decided once the account is known (a change of account
// reloads the page). The list holds hashes of the Account IDs allowed; null means no limit (a local build)
async function fullAccess(){
  const list=self.FW_FULL_IDS;
  if(list===null) return true;                   // a local build, with no list: everything
  if(!Array.isArray(list)) return false;         // access.js didn't load: only the music sections
  if(!sessionUid||!list.length||!(self.crypto&&crypto.subtle)) return false;
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('fretwise-full-access:'+sessionUid));
  return list.includes([...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''));
}
window.fretwiseReady=(active?Promise.resolve():ready).then(async()=>{ try{ window.FW_FULL=await fullAccess(); }catch(e){ window.FW_FULL=false; } });

async function init(){
  const [A,U,D]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
  const app=A.initializeApp(CFG);
  // inside the Android app no sign-in window is ever opened by the page, so what prepares it (slow, from the network) is left out
  const auth=NATIVE?U.initializeAuth(app,{persistence:[U.indexedDBLocalPersistence,U.browserLocalPersistence]}):U.getAuth(app);
  let db;
  try{ db=D.initializeFirestore(app,{ignoreUndefinedProperties:true,localCache:D.persistentLocalCache({tabManager:D.persistentMultipleTabManager()})}); }
  catch(e){ db=D.initializeFirestore(app,{ignoreUndefinedProperties:true}); }
  F={A,U,D,app,auth,db};
  if(!NATIVE) U.getRedirectResult(auth).catch(()=>{});
  await auth.authStateReady();
  const uid=auth.currentUser?auth.currentUser.uid:null;
  if(!active){ bindSession(uid); keepSession(uid); } else if(uid!==sessionUid) changeSession(uid);
  authKnown=true;
  U.onAuthStateChanged(auth,u=>{
    const id=u?u.uid:null; if(id!==sessionUid){ changeSession(id); return; }
    renderAcct(); if(u&&active) afterSignIn(u);
  });
  return F;
}
const me=()=>active&&F&&F.auth.currentUser&&F.auth.currentUser.uid===sessionUid?F.auth.currentUser:null;
function requireUser(){ const u=me(); if(!u) throw {code:'signed_out'}; return u; }

/* ---------- the store the app expects: data/users/<uid>/<name> -> users/<uid>/state/<name> ---------- */
function docRef(path){
  const m=/^data\/users\/([^/]+)\/([A-Za-z0-9_-]+)$/.exec(path);
  if(!m) throw {code:'invalid_argument'};
  if(m[1]!==requireUser().uid) throw {code:'not_granted'};
  return F.D.doc(F.db,'users',m[1],'state',m[2]);
}
const dbShim={ doc(path){ const r=docRef(path); return {
  async get(){ requireUser(); const s=await F.D.getDoc(r); requireUser(); return {exists:s.exists(),data:()=>s.data()}; },
  async set(v){ requireUser(); await F.D.setDoc(r,v); },
  onSnapshot(cb,err){ requireUser(); return F.D.onSnapshot(r,s=>{ if(!me()||s.metadata.hasPendingWrites) return; cb({exists:s.exists(),data:()=>s.data()}); },e=>{ if(me()&&err) err(e); }); }
}; } };
const userShim={ async id(){ const u=me(); return u?u.uid:null; } };
if(!window.claude) window.claude={ async use(name){ const f=await ready; if(!f||!me()) return null; if(name==='db') return dbShim; if(name==='user') return userShim; return null; } };

/* ---------- words: written by the Notion sync job, readable only by their owner ---------- */
window.fretwiseWordsSource={
  // true also while the account of the last visit is still being checked: load() waits for the answer
  signedIn:()=>!!me()||(active&&!authKnown&&!!sessionUid),
  signIn,
  async load(){
    const f=await ready; if(!f) throw {code:'not_configured'};
    const u=me(); if(!u) throw {code:'signed_out'};
    let snap;
    try{ snap=await f.D.getDocs(f.D.collection(f.db,'users',u.uid,'dict')); }
    catch(e){ throw {code:(e&&e.code)||'upstream_error'}; }
    requireUser();
    if(snap.empty) throw {code:'no_words'};
    const meta={}, parts={};
    snap.forEach(d=>{ const x=d.data(); if(d.id==='_meta') Object.assign(meta,x); else { const k=d.id.lastIndexOf('-'); const lang=d.id.slice(0,k), i=+d.id.slice(k+1); (parts[lang]=parts[lang]||[])[i]=x.rows||[]; } });
    const out={};
    Object.entries(meta.langs||{}).forEach(([lang,info])=>{
      const p=parts[lang]||[], rows=[]; for(let i=0;i<(info.chunks||p.length);i++) rows.push(...(p[i]||[]));
      out[lang]={t:info.t||meta.t||Date.now(),rows};
    });
    return out;
  }
};

/* ---------- signing in and out ---------- */
async function signIn(){
  const f=await ready; if(!f){ openDialog(); return; }
  if(NATIVE){
    // Google's own page doesn't open inside apps: the phone's account window gives a token for the same account
    try{ const {idToken}=await NATIVE.ask('signIn'); await f.U.signInWithCredential(f.auth,f.U.GoogleAuthProvider.credential(idToken)); }
    catch(e){ if(e.message!=='cancelled') toast('Sign-in didn’t work ('+(e.code||e.message)+').'); }
    return;
  }
  const p=new f.U.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'});
  try{ await f.U.signInWithPopup(f.auth,p); }
  catch(e){
    const c=e&&e.code;
    if(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment') await f.U.signInWithRedirect(f.auth,p);
    else if(c!=='auth/popup-closed-by-user'&&c!=='auth/cancelled-popup-request') toast('Sign-in didn’t work ('+(c||'unknown error')+').');
  }
}
async function signOut(){
  // the words live in the account: take the copy out of this browser too
  try{ LOCAL.removeItem('fretwise.words.data'); }catch(e){}
  try{ const t=LOCAL.getItem('fretwise.pushToken'); if(t) await removeToken(t); }catch(e){}
  if(NATIVE){ NATIVE.tell('signOut'); NATIVE.tell('remind',{plan:{on:false,hour:0,day:'',items:[],due:{}}}); }
  await F.U.signOut(F.auth); changeSession(null);
}
let pushLoaded=false;
async function afterSignIn(u){
  try{ await F.D.setDoc(F.D.doc(F.db,'users',u.uid),{seen:Date.now()},{merge:true}); }catch(e){}
  if(!me()||me().uid!==u.uid) return;
  const app=window.fretwiseApp; if(app){ app.reconnect(); app.refreshWords().then(()=>app.wordsChanged()); }
  pushLoaded=await loadPush();
  if(!me()||!pushLoaded) return;
  if(NATIVE) tellPlan(); else refreshToken();
}

/* ---------- daily reminders (Firebase Cloud Messaging) ---------- */
const pushRef=()=>F.D.doc(F.db,'users',requireUser().uid,'state','push');
const tz=()=>{ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Madrid'; }catch(e){ return 'Europe/Madrid'; } };
let PUSH={hour:19,items:{guitar:true,ukulele:true,chess:true,words:true,paintings:false,read:true},tokens:{}};
// sections added later (Read music) start switched on for devices that saved their choices before
async function loadPush(){ try{ const s=await F.D.getDoc(pushRef()); if(s.exists()){ const d=s.data(), items=Object.assign({},PUSH.items,d.items||{}); PUSH=Object.assign(PUSH,d); PUSH.items=items; } return true; }catch(e){ return false; } }
const pushSupported=()=>'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window;
const remindersOn=()=>!LOCAL?false:NATIVE?NATIVE.reminders&&LOCAL.getItem('fretwise.pushEnabled')==='1':!!LOCAL.getItem('fretwise.pushToken')&&pushSupported()&&Notification.permission==='granted';
// In the Android app the phone rings the reminder itself, from what the page tells it: the hour, today's
// counts and the words due over the next week. Said again when something changes and when the app is left.
let planSaid='';
function tellPlan(){
  const app=window.fretwiseApp; if(!NATIVE||!active||!app) return;
  const on=!!me()&&LOCAL.getItem('fretwise.pushEnabled')==='1', plan={on,hour:PUSH.hour,day:'',items:[],due:{}};
  if(on){
    if(!pushLoaded) return;
    const now=app.today(); plan.day=now.day;
    plan.items=ITEMS_NOW().filter(([k])=>PUSH.items[k]).map(([k,name])=>({name,done:now.done(k),goal:now.goal(k)}));
    if(ITEMS_NOW().some(([k])=>k==='words')&&PUSH.items.words) for(let i=0;i<7;i++){ const d=new Date(); d.setDate(d.getDate()+i); d.setHours(PUSH.hour,0,0,0); plan.due[app.dayKey(+d)]=app.wordsDue(+d); }
  }
  const t=JSON.stringify(plan); if(t===planSaid) return; planSaid=t; NATIVE.tell('remind',{plan});
}
if(NATIVE){ setInterval(tellPlan,30000); document.addEventListener('visibilitychange',()=>{ if(document.hidden) tellPlan(); }); }
let messagingReady=null;
async function messagingRuntime(){
  if(!messagingReady) messagingReady=(async()=>{
    const M=await import(SDK+'firebase-messaging.js');
    if(!(await M.isSupported())) throw new Error('unsupported');
    const messaging=M.getMessaging(F.app);
    // FCM delivers foreground messages to the page instead of the background worker.
    M.onMessage(messaging,async payload=>{
      if(!me()||LOCAL.getItem('fretwise.pushEnabled')!=='1'||Notification.permission!=='granted') return;
      const reg=await navigator.serviceWorker.ready;
      if(!me()||LOCAL.getItem('fretwise.pushEnabled')!=='1') return;
      const d=payload.data||{};
      await reg.showNotification(d.title||'Fretwise',{body:d.body||'',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:'fretwise-daily',renotify:true,data:{url:d.url||'./'}});
    });
    return {M,messaging};
  })().catch(e=>{ messagingReady=null; throw e; });
  return messagingReady;
}
async function getToken(){
  const {M,messaging}=await messagingRuntime();
  const reg=await navigator.serviceWorker.ready;
  return M.getToken(messaging,{vapidKey:CFG.vapidKey,serviceWorkerRegistration:reg});
}
async function saveToken(token){
  await F.D.setDoc(pushRef(),{hour:PUSH.hour,tz:tz(),items:PUSH.items,goal:10,tokens:{[token]:{t:Date.now(),ua:navigator.userAgent.slice(0,140)}}},{merge:true});
  LOCAL.setItem('fretwise.pushToken',token);
  LOCAL.setItem('fretwise.pushEnabled','1');
}
async function removeToken(token,disable=true){
  try{ await F.D.updateDoc(pushRef(),new F.D.FieldPath('tokens',token),F.D.deleteField()); }catch(e){}
  if(disable){ LOCAL.removeItem('fretwise.pushToken'); LOCAL.setItem('fretwise.pushEnabled','0'); }
}
async function refreshToken(){
  // tokens change now and then; keep this device's one current
  try{
    const old=LOCAL.getItem('fretwise.pushToken'), enabled=LOCAL.getItem('fretwise.pushEnabled');
    if(enabled==='0') return;
    if(!pushSupported()||Notification.permission!=='granted'||!CFG.vapidKey) return;
    const t=await getToken();
    let legacy; try{ legacy=window.localStorage.getItem('fretwise.pushToken'); }catch(e){}
    // A legacy token proves prior consent only when registered to this same account.
    const ownedLegacy=legacy&&PUSH.tokens&&PUSH.tokens[legacy];
    if(!me()||!t||!(enabled==='1'||old||ownedLegacy||(PUSH.tokens&&PUSH.tokens[t]))) return;
    // Save the replacement before deleting an expired registration; a failed write keeps the old one.
    await saveToken(t);
    if(old&&old!==t) await removeToken(old,false);
    if(ownedLegacy&&legacy!==t&&legacy!==old) await removeToken(legacy,false);
  }catch(e){}
}
async function enablePush(){
  if(NATIVE){
    try{ await NATIVE.ask('allowReminders'); NATIVE.reminders=true; LOCAL.setItem('fretwise.pushEnabled','1'); tellPlan(); say(`On. You’ll get a reminder at ${hh(PUSH.hour)} if you haven’t practised yet.`); }
    catch(e){ say(e.message==='blocked'?'Notifications are blocked for Fretwise. Allow them in the phone’s Settings › Apps › Fretwise, then try again.':'Couldn’t turn reminders on: '+e.message); }
    return renderDialog();
  }
  if(!pushSupported()) return say('This browser can’t show notifications.');
  if(!CFG.vapidKey) return say('Reminders need the Web Push key (vapidKey) in firebase-config.js.');
  const perm=await Notification.requestPermission();
  if(perm!=='granted') return say('Notifications are blocked for this site. Allow them in the browser’s site settings, then try again.');
  say('Turning reminders on…');
  try{ const t=await getToken(); await saveToken(t); say(`On. You’ll get a reminder at ${hh(PUSH.hour)} if you haven’t practised yet.`); }
  catch(e){ say('Couldn’t turn reminders on: '+((e&&e.message)||e)); }
  renderDialog();
}
async function disablePush(){ if(NATIVE){ LOCAL.setItem('fretwise.pushEnabled','0'); tellPlan(); say('Reminders are off on this device.'); return renderDialog(); } const t=LOCAL.getItem('fretwise.pushToken'); if(t) await removeToken(t); say('Reminders are off on this device.'); renderDialog(); }
async function savePushSettings(){ tellPlan(); try{ await F.D.setDoc(pushRef(),{hour:PUSH.hour,tz:tz(),items:PUSH.items,goal:10},{merge:true}); say('Saved.'); }catch(e){ say('Couldn’t save: '+(e.code||e.message)); } }
async function testNotification(){
  if(NATIVE) return NATIVE.ask('testReminder').then(()=>say('Sent.'),()=>say('Turn reminders on first, so the phone lets Fretwise notify you.'));
  try{ const reg=await navigator.serviceWorker.ready; await reg.showNotification('Fretwise',{body:'Notifications work on this device.',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:'fretwise-test'}); }
  catch(e){ say('This device couldn’t show a notification.'); }
}
const hh=h=>String(h).padStart(2,'0')+':00';

/* ---------- install as an app ---------- */
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); installEvt=e; renderDialog(); });
// The page opens from the copy on the device (sw.js), and a newer version is fetched meanwhile. When it is in,
// the page starts again with it: at once if the home screen hasn't been touched yet, otherwise on going back to the
// home screen or leaving the app there. Inside a section it never does by itself: an Update button shows at the top.
// (A phone keeps an app running for days, so "the next opening" may never come.)
if('serviceWorker' in navigator){
  const SW=navigator.serviceWorker; let had=!!SW.controller, touched=false, reg=null, asked=Date.now();
  const swap=arrived=>{ const app=window.fretwiseApp; if(newer&&active&&app&&app.atHome()&&!(dlg&&dlg.open)&&(document.hidden||!touched||arrived===true)){ newer=false; location.reload(); } };
  window.fretwiseHome=()=>{ if(newer) setTimeout(swap,0,true); };   // src/app.html, on showing the home screen
  for(const ev of ['pointerdown','keydown']) document.addEventListener(ev,()=>{ touched=true; },true);
  SW.addEventListener('controllerchange',()=>{ if(had){ newer=true; swap(); if(newer) renderAcct(); } had=true; });
  window.addEventListener('load',()=>{ SW.register('sw.js').then(r=>{ reg=r; if(had) return r.update(); }).catch(()=>{}); });   // asked for: on its own the browser may take minutes
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) return swap();
    touched=false; swap();
    // left open, as phones do with apps: look for a newer version on coming back
    if(reg&&Date.now()-asked>6e5){ asked=Date.now(); reg.update().catch(()=>{}); }
  });
}

/* ---------- UI: account button in the header and a dialog ---------- */
const css=`
.acct{display:flex;flex-wrap:wrap;gap:8px}
.inst-btn.upd{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.acct-btn{display:flex;align-items:center;gap:8px}
.acct-btn .av{width:22px;height:22px;border-radius:50%;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;font-size:.75rem;font-weight:800;overflow:hidden}
.acct-btn .av img{width:100%;height:100%;object-fit:cover}
dialog.fw{border:1px solid var(--line);border-radius:18px;background:var(--surface);color:var(--ink);padding:0;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px)}
dialog.fw::backdrop{background:rgba(10,14,18,.5)}
dialog.fw .in{padding:18px 18px 16px;display:flex;flex-direction:column;gap:14px}
dialog.fw h2{font-family:var(--font-display);font-weight:800;font-size:1.25rem;margin:0}
dialog.fw h3{font-family:var(--font-display);font-weight:800;font-size:1rem;margin:0 0 6px}
dialog.fw .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
dialog.fw .muted{color:var(--muted);font-size:.88rem}
dialog.fw code{font-family:var(--font-mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--line);border-radius:6px;padding:2px 6px;word-break:break-all}
dialog.fw label{display:flex;gap:8px;align-items:center}
dialog.fw select{border:1px solid var(--line);background:var(--surface-2);border-radius:8px;padding:6px 8px}
dialog.fw section{border-top:1px solid var(--line);padding-top:12px}
.fw-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:12px;font-size:.9rem;z-index:50;max-width:calc(100vw - 32px)}`;
const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dlg=null, msg='';
function say(t){ msg=t; const el=dlg&&dlg.querySelector('[data-msg]'); if(el) el.textContent=t; }
function toast(t){ const d=document.createElement('div'); d.className='fw-toast'; d.textContent=t; document.body.appendChild(d); setTimeout(()=>d.remove(),4200); }

function renderAcct(){
  const el=document.getElementById('acct'); if(!el) return;
  const up=newer?'<button type="button" class="inst-btn upd" data-fw="update" title="A new version is ready">Update</button>':'';
  if(!CONFIGURED||!authKnown){ el.innerHTML=up; return; }
  const u=me();
  if(!u){ el.innerHTML=up+'<button type="button" class="inst-btn" data-fw="signin">Sign in</button>'; return; }
  const name=(u.displayName||u.email||'Account').split(' ')[0];
  el.innerHTML=up+`<button type="button" class="inst-btn acct-btn" data-fw="open" aria-label="Account and reminders"><span class="av">${u.photoURL?`<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">`:esc(name[0])}</span>${esc(name)}</button>`;
}
function openDialog(){
  if(!dlg){
    dlg=document.createElement('dialog'); dlg.className='fw'; document.body.appendChild(dlg);
    dlg.addEventListener('click',onDlgClick); dlg.addEventListener('change',onDlgChange);
    dlg.addEventListener('click',e=>{ if(e.target===dlg) dlg.close(); });
  }
  msg=''; renderDialog(); if(!dlg.open) dlg.showModal();
  if(me()) loadPush().then(renderDialog);
}
function renderDialog(){
  if(!dlg) return;
  const u=me(), on=remindersOn();
  let h='<div class="in">';
  if(!CONFIGURED){
    h+='<h2>Fretwise</h2><p class="muted">This copy isn’t connected to Firebase yet, so progress is saved in this browser only. Fill in firebase-config.js to add sign-in, sync and reminders.</p>';
  }else if(!u){
    h+='<h2>Sign in</h2><p class="muted">Sign in with Google to sync progress between devices and to load your dictionaries.</p><div class="row"><button type="button" class="btn primary" data-fw="signin">Sign in with Google</button></div>';
  }else{
    h+=`<h2>${esc(u.displayName||'Your account')}</h2><div class="muted">${esc(u.email||'')}<br>Progress syncs to this account on every device you sign in on.</div>`;
    h+=themeHtml();
    h+=`<section><h3>Daily reminder</h3><div class="muted" style="margin-bottom:8px">One notification a day for anything you haven’t done yet today, plus words due for review.</div>`;
    h+=`<label><input type="checkbox" data-fw="pushon" ${on?'checked':''}> Remind me on this device</label>`;
    h+=`<div class="row" style="margin-top:8px"><span class="muted">At</span><select data-fw="hour">${Array.from({length:18},(_,i)=>i+6).map(x=>`<option value="${x}" ${x===PUSH.hour?'selected':''}>${hh(x)}</option>`).join('')}</select><span class="muted">${esc(tz())}</span></div>`;
    h+=`<div class="row" style="margin-top:8px">${ITEMS_NOW().map(([k,l])=>`<label><input type="checkbox" data-fw="item" value="${k}" ${PUSH.items[k]?'checked':''}> ${l}</label>`).join('')}</div>`;
    h+=`<div class="row" style="margin-top:8px"><button type="button" class="btn quiet" data-fw="test">Send a test notification</button></div></section>`;
    // Lichess: link the account for puzzles, or sign out of it (the app keeps the link in sync across devices)
    const li=window.fretwiseApp&&window.fretwiseApp.lichess&&window.fretwiseApp.lichess.state();
    if(li&&li.web){
      h+=`<section><h3>Lichess</h3>`;
      if(li.on) h+=`<div class="muted" style="margin-bottom:8px">Linked as <b>${esc(li.user||'your account')}</b> · puzzle rating ${li.rating}${li.waiting?` · ${li.waiting} ${li.waiting===1?'result':'results'} waiting to be sent`:''}. Chess puzzles come from your Lichess account and every result goes back to it, on every device you sign in on.</div><div class="row"><button type="button" class="btn" data-fw="li-signout">Sign out of Lichess</button></div>`;
      else h+=`<div class="muted" style="margin-bottom:8px">Link your Lichess account: chess puzzles then come from it, at your Lichess rating, and every result is sent back. You approve it on lichess.org; Fretwise never sees your password. Sign out any time: your rating stays and nothing more is sent.</div>${li.error?`<div class="muted" style="color:var(--bad);margin-bottom:8px">${esc(li.error)}</div>`:''}<div class="row"><button type="button" class="btn" data-fw="li-connect">Connect Lichess</button></div>`;
      h+=`</section>`;
    }
    if(installEvt) h+=`<section><h3>Install</h3><div class="row"><span class="muted">Add Fretwise to your home screen, with its own window and icon.</span><button type="button" class="btn" data-fw="install">Install</button></div></section>`;
    h+=`<section><h3>Account ID</h3><div class="muted" style="margin-bottom:6px">Share this ID with the app owner to receive dictionaries or the whole app.</div><div class="row"><code>${esc(u.uid)}</code><button type="button" class="btn quiet" data-fw="copy">Copy</button></div></section>`;
    h+=`<div class="row"><button type="button" class="btn quiet" data-fw="signout">Sign out</button><span style="flex:1"></span><button type="button" class="btn primary" data-fw="close">Done</button></div>`;
  }
  if(!u) h+=themeHtml()+'<div class="row"><span style="flex:1"></span><button type="button" class="btn" data-fw="close">Close</button></div>';
  h+=`<div class="muted" data-msg aria-live="polite">${esc(msg)}</div></div>`;
  dlg.innerHTML=h;
}
// the look of the app: following the device, or always light or dark (synced with the account)
function themeHtml(){
  const T=window.fretwiseApp&&window.fretwiseApp.theme; if(!T) return '';
  const now=T.get();
  return `<section><h3>Appearance</h3><div class="row">${[['auto','Like the device'],['sun','Light by day, dark at night'],['light','Light'],['dark','Dark']].map(([v,l])=>`<label><input type="radio" name="fwtheme" data-fw="theme" value="${v}" ${now===v?'checked':''}> ${l}</label>`).join('')}</div><div class="muted" style="margin-top:6px">“Like the device” follows the phone’s or computer’s dark mode; in a browser, the browser’s own theme setting comes first. “Light by day” turns dark at sunset and light at sunrise where you are: it asks for this device’s location once, kept roughly and only on the device.</div></section>`;
}
function onDlgClick(e){
  const b=e.target.closest('[data-fw]'); if(!b||b.tagName==='INPUT'||b.tagName==='SELECT') return;
  const a=b.dataset.fw;
  if(a==='close') dlg.close();
  else if(a==='signin'){ dlg.close(); signIn(); }
  else if(a==='signout') signOut();
  else if(a==='test') testNotification();
  else if(a==='li-connect'){ say('Opening lichess.org…'); window.fretwiseApp.lichess.connect(); }
  else if(a==='li-signout'){ say('Signing out of Lichess…'); Promise.resolve(window.fretwiseApp.lichess.signOut()).then(()=>{ msg='Signed out of Lichess. Your rating stays in Fretwise.'; renderDialog(); }); }
  else if(a==='install'&&installEvt){ installEvt.prompt(); installEvt=null; renderDialog(); }
  else if(a==='copy'){ navigator.clipboard&&navigator.clipboard.writeText(me().uid).then(()=>say('Copied.'),()=>say('Select the ID and copy it by hand.')); }
}
function onDlgChange(e){
  const t=e.target, a=t.dataset.fw;
  if(a==='pushon') (t.checked?enablePush:disablePush)();
  else if(a==='hour'){ PUSH.hour=+t.value; savePushSettings(); }
  else if(a==='item'){ PUSH.items[t.value]=t.checked; savePushSettings(); }
  else if(a==='theme'&&t.checked&&window.fretwiseApp&&window.fretwiseApp.theme) window.fretwiseApp.theme.set(t.value);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('#acct [data-fw]'); if(!b) return;
  if(b.dataset.fw==='update') location.reload(); else if(b.dataset.fw==='signin') signIn(); else openDialog();
});
document.addEventListener('DOMContentLoaded',renderAcct);
})();
