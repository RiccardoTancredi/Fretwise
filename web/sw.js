/* Fretwise service worker: keeps the app usable offline and shows the daily reminder. */
const VERSION='__BUILD__';
const CACHE='fretwise-'+VERSION, RUNTIME='fretwise-runtime', PICS='fretwise-pics', FAV='fretwise-fav', SOUNDS='fretwise-sounds';
// the page and its scripts go together: all of one version, or the update waits
const CORE=['index.html','native.js','platform.js','account-storage.js','firebase-config.js','access.js'];
const SHELL=['./',...CORE,'manifest.webmanifest','puzzles.json','paintings.json','icons/icon-192.png','icons/badge-96.png'];
const CDN=/^https:\/\/(cdn\.jsdelivr\.net\/npm\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/|www\.gstatic\.com\/firebasejs\/)/;
// paintings' pictures (the card and gallery sizes, not the full-screen one): the last ones seen are kept
const PIC=/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/.*[?&]width=(900|320)\b/, KEEP_PICS=250;

importScripts('firebase-config.js');
const CFG=self.FIREBASE_CONFIG||{};
// (not inside the Android app, which has no web push: there it would only slow the start)
if('PushManager' in self&&CFG.apiKey&&!/^REPLACE/.test(CFG.apiKey)&&CFG.messagingSenderId){
  try{
    importScripts('https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js');
    firebase.initializeApp(CFG);
    // reminders arrive as data messages, so this worker decides how they look
    firebase.messaging().onBackgroundMessage(m=>{
      const d=m.data||{};
      return self.registration.showNotification(d.title||'Fretwise',{body:d.body||'',icon:'icons/icon-192.png',badge:'icons/badge-96.png',tag:'fretwise-daily',renotify:true,data:{url:d.url||'./'}});
    });
  }catch(e){}
}

self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    // asked again from the site, never from the browser's own ten-minute memory
    const add=async u=>{ const r=await fetch(u,{cache:'no-cache'}); if(!r.ok) throw new Error(u+' '+r.status); await c.put(u,r); };
    await Promise.all(SHELL.map(u=>CORE.includes(u)?add(u):add(u).catch(()=>{})));
    // while the site is being published its servers can still hand out the old page: then try again later
    if(!(await (await c.match('index.html')).text()).includes('content="'+VERSION+'"')){ await caches.delete(CACHE); throw new Error('the new page is not out yet'); }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('fretwise-')&&![CACHE,RUNTIME,PICS,FAV,SOUNDS].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
async function trim(c,n=60){ const ks=await c.keys(); for(let i=0;i<ks.length-n;i++) await c.delete(ks[i]); }
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin===location.origin&&/\/sounds\//.test(url.pathname)){
    // the piano samples never change: kept on the device across updates, so they download once
    e.respondWith(caches.open(SOUNDS).then(async c=>{ const hit=await c.match(req); if(hit) return hit; const r=await fetch(req); if(r.ok) c.put(req,r.clone()); return r; }));
    return;
  }
  if(url.origin===location.origin){
    // app files: this version's copy, at once and whatever the signal. A new version comes with a new worker,
    // which the browser looks for at every opening; platform.js then swaps the page. Anything else: the network
    e.respondWith((async()=>{
      const c=await caches.open(CACHE), page=req.mode==='navigate';
      const hit=await c.match(req,{ignoreSearch:true}); if(hit) return hit;
      try{ return await fetch(req); }catch(err){ return (page&&await c.match('index.html'))||Response.error(); }
    })());
    return;
  }
  if(PIC.test(req.url)){
    // a favourite's picture, or one seen lately, straight from the device; otherwise fetch it and keep it
    e.respondWith((async()=>{ const hit=await caches.match(req.url,{cacheName:FAV})||await caches.match(req.url,{cacheName:PICS}); if(hit) return hit;
      const r=await fetch(req); if(r.ok||r.type==='opaque'){ const c=await caches.open(PICS); c.put(req.url,r.clone()).then(()=>trim(c,KEEP_PICS)).catch(()=>{}); } return r; })());
    return;
  }
  if(CDN.test(req.url)){
    // pinned library versions and fonts never change: the saved copy first
    e.respondWith(caches.open(RUNTIME).then(async c=>{ const hit=await c.match(req); if(hit) return hit; const r=await fetch(req); if(r.ok||r.type==='opaque'){ c.put(req,r.clone()); trim(c); } return r; }));
  }
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{
    for(const w of ws){ if(w.url.startsWith(self.registration.scope)&&'focus' in w) return w.focus(); }
    return clients.openWindow(url);
  }));
});
