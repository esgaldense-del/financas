const C="financas-v2";
const BASE=["./","index.html","app.js","config.js","nuvem.js","manifest.webmanifest","icone-192.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(BASE)))});
self.addEventListener("activate",e=>e.waitUntil(clients.claim()));
// rede primeiro, para atualizações chegarem; cópia guardada quando estiver sem internet
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
 if(e.request.method!=="GET"||![location.hostname,"www.gstatic.com","fonts.gstatic.com","fonts.googleapis.com"].includes(u.hostname))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request)))});
