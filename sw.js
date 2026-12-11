const CACHE='starlight-racing-v3';
const base=self.registration.scope;
const url=p=>new URL(p,base).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(['index.html','launch.html','manifest.webmanifest','icon-192.png','icon-512.png'].map(p=>new Request(url(p),{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(base))return;if(e.request.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(CACHE);const key=url(u.pathname.endsWith('/launch.html')?'launch.html':'index.html');const cached=await c.match(key);if(cached)return cached;try{return await fetch(key)}catch(_){return new Response('Offline cache unavailable',{status:503})}})());return;}e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(e.request)||fetch(e.request)})());});
