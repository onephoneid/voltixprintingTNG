const V='vxn-b0a5ab17',F='vxn-font',A='/nabung-nikah/app/';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll([A,'/nabung-nikah/tema.js?v=1'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('vxn-')&&n!==V&&n!==F).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open(F).then(async c=>(await c.match(r))||fetch(r).then(x=>{c.put(r,x.clone());return x})));return}
  if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return; /* data tabungan tidak pernah disimpan di sini */
  if(r.mode==='navigate'){if(u.search)return;e.respondWith(fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(V).then(c=>c.put(A,y))}return x}).catch(()=>caches.match(A)));return}
  e.respondWith(fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(V).then(c=>c.put(r,y))}return x}).catch(()=>caches.match(r)));
});
