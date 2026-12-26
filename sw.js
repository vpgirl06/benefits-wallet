// Saves the whole app on install so it opens without a signal. Network first when online.
const CACHE='bw-v1';
const FILES=['./','index.html','style.css','app.js','parse.js','manifest.json','icon-180.png','icon-512.png','vendor/tesseract.min.js','vendor/worker.min.js','vendor/tesseract-core-lstm.wasm.js','vendor/tesseract-core-simd-lstm.wasm.js','vendor/tesseract-core-relaxedsimd-lstm.wasm.js','vendor/eng.traineddata.gz'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(caches.open(CACHE).then(async c=>{try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}catch(x){return(await c.match(e.request,{ignoreSearch:true}))||Response.error()}}))});
