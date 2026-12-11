const CACHE='starlight-racing-v2';
const base=self.registration.scope;
const url=p=>new URL(p,base).href;
const files=['index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(files.map(p=>new Request(url(p),{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(base))return; if(e.request.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(CACHE);try{const r=await fetch(url('index.html'),{cache:'no-cache'});if(r.ok){await c.put(url('index.html'),r.clone());return r;}}catch(_){}return await c.match(url('index.html'))||await caches.match(url('index.html'))||Response.error();})());return;}e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(e.request)||await fetch(e.request);})());});
