const CACHE='sahkoauto-pages-v4',FILES=['./','./index.html','./style.css','./app.js','./cloud.js','./cloud-config.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sahkoauto-pages-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(e.request);
   if(response.ok){await cache.put(e.request,response.clone());return response;}
   return await cache.match(e.request)||(e.request.mode==='navigate'?await cache.match('./index.html'):null)||response;
  }catch(err){
   return await cache.match(e.request)||(e.request.mode==='navigate'?await cache.match('./index.html'):null)||Response.error();
  }
 })());
});
