/* Production builds inject a complete, content-versioned shell. Never cache API/scan responses. */
const CACHE = "cropguard-shell-v1";
const PRECACHE = ["/", "/index.html"];
const PRODUCTION_SHELL = false;
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => event.waitUntil(
  // Keep one previous build for already-open tabs that request its hashed chunks.
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("cropguard-shell-") && key !== CACHE).slice(0, -1).map(key => caches.delete(key)))).then(() => self.clients.claim())
));
self.addEventListener("message", event => {
  if (event.data?.type !== "CACHE_VISITED_ASSETS" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(event.data.urls.slice(0, 200).filter(name => {
    try { const url = new URL(name); return url.origin === self.location.origin && /^\/(src\/|assets\/|node_modules\/\.vite\/|@vite\/|@react-refresh)/.test(url.pathname); }
    catch { return false; }
  }).map(url => cache.add(url)))));
});
self.addEventListener("fetch", event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api") || !["document", "script", "style", "font"].includes(req.destination)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (PRODUCTION_SHELL) {
      // Keep HTML and its asset graph from the same fully installed build.
      // Static build files are identical across Origin request-header variants.
      // Vite preview emits Vary: Origin, while precache and module requests differ.
      const saved = await cache.match(req.mode === "navigate" ? "/index.html" : req, { ignoreVary: true });
      if (saved) return saved;
      if (req.mode !== "navigate") {
        const previous = await caches.match(req, { ignoreVary: true });
        if (previous) return previous;
      }
    }
    try {
      const response = await fetch(req);
      if (response.ok) await cache.put(req, response.clone());
      return response;
    } catch {
      const cached = await cache.match(req, { ignoreVary: true });
      if (cached) return cached;
      if (req.mode === "navigate") return (await cache.match("/index.html")) || Response.error();
      return Response.error();
    }
  })());
});
