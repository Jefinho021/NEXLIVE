const CACHE = "nexlive-shell-v15";
const FILES = ["./", "./index.html", "./style.css", "./app.js", "./auth.js", "./auth-config.js", "./nex-pet.js", "./manifest.webmanifest", "./assets/nexlive-icon.svg"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("nexlive-shell-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const target=new URL(request.url);
  const scope=new URL(self.registration.scope);
  if (!target.pathname.startsWith(scope.pathname)) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put("./index.html",copy)).catch(()=>{}));}return response;
    }).catch(() => caches.match("./index.html")));
    return;
  }
  if(!FILES.some(file=>new URL(file,scope).href===target.href))return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(()=>{})); }
    return response;
  })));
});
