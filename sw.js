// Service worker: deja Brevete Perú usable sin conexión.
// App shell (HTML/CSS/JS) precacheado; imágenes de señales y rótulos se
// cachean sobre la marcha la primera vez que se ven, así no hace falta
// mantener aquí una lista manual de cada archivo de assets/.
// Al publicar cambios, sube este número y el "?v=" de los HTML y de esta lista:
// el hosting guarda CSS y JS varios días y sin eso se mezclarían versiones.
const CACHE_VERSION = "brevete-v14";
const SHELL_ASSETS = [
  "index.html",
  "senales-transito.html",
  "privacidad.html",
  "css/style.css?v=14",
  "manifest.webmanifest",
  "assets/fonts/archivo-latin.woff2",
  "assets/fonts/archivo-latin-ext.woff2",
  "js/data.js?v=14",
  "js/data-2a.js?v=14",
  "js/data-2b.js?v=14",
  "js/data-3a.js?v=14",
  "js/data-3b.js?v=14",
  "js/data-3c.js?v=14",
  "js/data-b.js?v=14",
  "js/data-b2c.js?v=14",
  "js/signs.js?v=14",
  "js/srs.js?v=14",
  "js/app.js?v=14",
  "js/site.js?v=14",
  "js/ads.js?v=14",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/favicon.svg",
];

// Cloudflare Pages redirige "pagina.html" a "pagina". El navegador rechaza una
// respuesta redirigida al abrir una página, así que se guarda una copia limpia.
async function precache(cache, url){
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo guardar ${url}: ${res.status}`);
  const clean = res.redirected
    ? new Response(await res.blob(), { status: res.status, headers: res.headers })
    : res;
  await cache.put(url, clean);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => Promise.all(SHELL_ASSETS.map((url) => precache(cache, url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // no tocar lo que venga de otros dominios

  const isImage = /\/assets\//.test(url.pathname);
  if (isImage){
    // Cache-first: las imágenes de señales/rótulos no cambian una vez publicadas.
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
        return res;
      }).catch(() => cached))
    );
    return;
  }

  // App shell: red primero (para recibir actualizaciones), con respaldo en caché sin conexión.
  event.respondWith(
    fetch(req).then((res) => {
      if (res.ok && !res.redirected){
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || caches.match("index.html")))
  );
});
