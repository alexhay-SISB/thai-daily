const CACHE='thai-daily-v1-practice-sentences';
const ROOT=new URL('./',self.location.href);
const ASSETS=['./','index.html','style.css','app.js','core.js','words.json','practice.json','widget.js','config.json','manifest.json','icon-180.png','icon-192.png','icon-512.png'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('thai-daily-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
 if(event.request.mode==='navigate'){
  event.respondWith(fetch(event.request).catch(()=>caches.match(new URL('index.html',ROOT).href)));return;
 }
 if(!ASSETS.includes(url.href) && !/^audio\/vachana-(female|male)\/((word|example)-[1-9]\d{0,2}|practice-[1-9]\d{0,2}-[1-3])\.mp3$/.test(url.pathname.slice(ROOT.pathname.length)))return;
 if(event.request.headers.has('range'))return;
 event.respondWith(fetch(event.request).then(response=>{if(response.ok){const clone=response.clone();caches.open(CACHE).then(c=>c.put(event.request,clone));}return response;}).catch(()=>caches.match(event.request)));
});
