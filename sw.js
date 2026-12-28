// Cambia la versión al actualizar index.html para forzar la recarga de la caché
const CACHE = "usus-3.19.0";
const CORE = ["./", "index.html", "ejercicios.json", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "favicon-48.png",
  "fonts/instrument-sans-400.woff2", "fonts/instrument-sans-500.woff2", "fonts/instrument-sans-600.woff2", "fonts/instrument-sans-700.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
// La beta (…/beta/) comparte dominio: cada versión borra solo sus propias cachés y la principal no toca nada de /beta/
const FAM = CACHE.startsWith("usus-beta-") ? "usus-beta-" : "usus-";
const mine = k => k.startsWith(FAM) && (FAM === "usus-beta-" || !k.startsWith("usus-beta-"));
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => mine(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).hostname === "api.github.com") return;   // aviso de versiones nuevas (APK): siempre a la red, nunca de la caché
  if (FAM === "usus-" && new URL(req.url).pathname.startsWith(new URL("beta/", self.registration.scope).pathname)) return;
  // Red primero para la página (coge actualizaciones), caché si no hay conexión
  // Algo compartido con Usus (?share&text=…): la página guardada, sin pasar por el servidor (el texto puede ser largo)
  if (req.mode === "navigate" && new URL(req.url).searchParams.has("share")) { e.respondWith(caches.match("index.html").then(h => h || fetch("index.html"))); return; }
  // USU-018: solo se guarda como index.html la página de la app (la raíz o index.html) y si ha llegado bien
  if (req.mode === "navigate") {
    const p = new URL(req.url).pathname, root = new URL("./", self.registration.scope).pathname, app = p === root || p === root + "index.html";
    e.respondWith(fetch(req).then(r => { if (app && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put("index.html", c)); } return r; })
      .catch(() => app ? caches.match("index.html") : caches.match("index.html").then(h => h || Response.error())));
    return;
  }
  // Lo de otros dominios (fotos de perfil, imágenes de Blossom…): a la red, sin guardarlo
  if (new URL(req.url).origin !== self.location.origin) return;
  // Caché primero para lo demás (incluidas las fuentes)
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
    return r;
  }).catch(() => hit)));
});
