/* EKIDEN ATLAS service worker.
   Built copies replace CACHE_VERSION and PRECACHE. Versioned (?v=) static files are
   cache-first. HTML uses stale-while-revalidate so a repeat launch can paint from
   cache. official-records.json and cross-origin APIs stay network-first / uncached
   as the primary path so official data never sticks after a deploy. */
const CACHE_VERSION='__ATLAS_CACHE_VERSION__';
const PRECACHE=__ATLAS_PRECACHE__;
const CACHE='atlas-'+CACHE_VERSION;
const VERSIONED=/\?v=[0-9a-f]{12}(?:&|$)/;

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(PRECACHE);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('atlas-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(url.pathname==='/sw.js')return;
  if(isOfficialRecords(url)){
    event.respondWith(networkFirst(request));
    return;
  }
  if(request.mode==='navigate'||(request.headers.get('accept')||'').includes('text/html')){
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if(VERSIONED.test(url.search)||isStaticPath(url.pathname)){
    event.respondWith(cacheFirst(request));
    return;
  }
  event.respondWith(networkFirst(request));
});

function isOfficialRecords(url){
  return url.pathname==='/data/official-records.json'||url.pathname.endsWith('/data/official-records.json');
}
function isStaticPath(pathname){
  return pathname==='/style.css'||pathname.startsWith('/js/')||pathname.startsWith('/data/')||pathname.startsWith('/assets/')||pathname==='/favicon.svg';
}
async function cacheFirst(request){
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request);
  if(cached)return cached;
  const fresh=await fetch(request);
  if(fresh.ok)cache.put(request,fresh.clone());
  return fresh;
}
async function networkFirst(request){
  const cache=await caches.open(CACHE);
  try{
    const fresh=await fetch(request);
    if(fresh.ok)cache.put(request,fresh.clone());
    return fresh;
  }catch(error){
    const cached=await cache.match(request);
    if(cached)return cached;
    throw error;
  }
}
async function staleWhileRevalidate(request){
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request);
  const fetching=fetch(request).then(fresh=>{
    if(fresh.ok)cache.put(request,fresh.clone());
    return fresh;
  }).catch(()=>null);
  if(cached){
    fetching.catch(()=>{});
    return cached;
  }
  const fresh=await fetching;
  if(fresh)return fresh;
  const fallback=await cache.match('/')||await cache.match('/index.html');
  if(fallback)return fallback;
  throw new Error('offline');
}
