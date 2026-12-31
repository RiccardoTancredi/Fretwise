/* The page's half of the Android app (android/, Bridge.kt). In a browser this file does nothing.
   Inside the app it gives the page the phone's voices, under the browser's own names (speechSynthesis),
   and window.fwNative for what platform.js asks: Google sign-in and the daily reminder. */
(function(){
'use strict';
const port=window.FretwiseNative; if(!port) return;
let n=0; const waiting=new Map(), heard={};
port.onmessage=e=>{
  let m; try{ m=JSON.parse(e.data); }catch(x){ return; }
  if(m.event){ if(heard[m.event]) heard[m.event](m); return; }
  const w=waiting.get(m.id); if(!w) return; waiting.delete(m.id);
  if(m.error) w.no(new Error(m.error)); else w.yes(m);
};
const tell=(what,more)=>port.postMessage(JSON.stringify(Object.assign({do:what},more)));
const ask=(what,more)=>new Promise((yes,no)=>{ waiting.set(++n,{yes,no}); tell(what,Object.assign({id:n},more)); });
// reminders: whether the phone lets the app show notifications
// dark: whether the phone is in dark mode, known before the page is drawn (the browser inside the app doesn't
// always report it to the page on its own)
const N=window.fwNative={ask,tell,version:'',reminders:false,dark:window.FretwiseNight};
const night=m=>{ if(typeof m.dark!=='boolean'||m.dark===N.dark) return; N.dark=m.dark; window.dispatchEvent(new Event('fwnight')); };
heard.night=night;
const hello=()=>ask('hello').then(m=>{ N.version=m.version; N.reminders=m.reminders; night(m); });
hello();
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) hello(); });

/* ---------- the voice ---------- */
const LANGS=['es','fr','ca'];
let voices=[], now=null, said=0; const onVoices=[];
class Utterance{ constructor(text){ this.text=text; this.lang=''; this.rate=1; this.voice=null; this.onend=this.onerror=null; } }
const synth={
  get speaking(){ return !!now; }, pending:false, paused:false,
  getVoices:()=>voices,
  addEventListener(type,f){ if(type==='voiceschanged') onVoices.push(f); },
  removeEventListener(type,f){ const i=onVoices.indexOf(f); if(i>=0) onVoices.splice(i,1); },
  speak(u){ now={u,said:String(++said)}; tell('say',{said:now.said,text:u.text,lang:(u.voice&&u.voice.lang)||u.lang,voice:u.voice?u.voice.id:'',rate:u.rate}); },
  cancel(){ now=null; tell('hush'); },
  pause(){}, resume(){}
};
// only the end of the phrase being said counts: one cut short by the next also ends
heard.said=m=>{ if(!now||m.said!==now.said) return; const u=now.u; now=null; if(u.onend) u.onend({}); };
for(const [k,v] of [['speechSynthesis',synth],['SpeechSynthesisUtterance',Utterance]]) Object.defineProperty(window,k,{value:v,configurable:true,writable:true});
// Android names its voices "es-es-x-eea-local": call them by country and number, best first
ask('voices',{langs:LANGS}).then(m=>{
  const count={};
  voices=m.voices.map(v=>{ const place=v.country||v.lang, i=count[v.lang]=(count[v.lang]||0)+1; return {id:v.id,lang:v.lang,name:`${place} ${i}`,localService:true,default:false}; });
  onVoices.forEach(f=>f());
}).catch(()=>{});

/* ---------- the strips behind the phone's bars follow the page's colours ---------- */
const hex=c=>{ const p=(c.match(/[\d.]+/g)||[]).slice(0,3); return p.length===3?'#'+p.map(x=>Math.round(+x).toString(16).padStart(2,'0')).join(''):''; };
let shown='';
function look(){
  const background=hex(getComputedStyle(document.body).backgroundColor); if(!background||background===shown) return; shown=background; home();
  const [r,g,b]=[1,3,5].map(i=>parseInt(background.slice(i,i+2),16));
  tell('look',{background,dark:.3*r+.59*g+.11*b<128});
}
/* ---------- the home screen: drawn, and later standing still, so the app can keep its picture for the next opening ---------- */
let drawn=false, still=0;
function home(){
  const app=window.fretwiseApp; if(!app||!app.atHome()) return;
  if(!drawn){ drawn=true; requestAnimationFrame(()=>requestAnimationFrame(()=>tell('home'))); }
  clearTimeout(still); still=setTimeout(()=>{
    if(app.atHome()&&!document.hidden&&!window.scrollY&&!document.querySelector('dialog[open],.fw-toast')) tell('picture',{until:app.lookUntil()});
  },1000);
}
document.addEventListener('DOMContentLoaded',()=>{
  look();
  for(const id of ['home','acct']){ const el=document.getElementById(id); if(el) new MutationObserver(home).observe(el,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']}); }
  document.addEventListener('scroll',home,{passive:true}); home();
  new MutationObserver(look).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',look);
});
})();
