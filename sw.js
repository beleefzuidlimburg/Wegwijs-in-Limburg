/* Zorgt dat de app ook zonder internet werkt.
   Pas je iets aan in de app? Verhoog dan het nummer hieronder (v1 -> v2),
   anders zien telefoons de oude versie. */
const VERSIE = "wegwijs-v32";
const BESTANDEN = [
  "./", "index.html", "manifest.webmanifest",
  "css/app.css", "js/scholen.js", "js/teksten.js", "js/app.js", "img/welkom.jpg", "img/welkom-avond.jpg", "img/merk.png", "img/merk-wit.png", "img/merk-weg.png", "img/merk-figuren.png", "img/merk-weg-wit.png", "img/merk-figuren-wit.png",
  "fonts/atkinson-400.woff2", "fonts/atkinson-400-italic.woff2", "fonts/atkinson-700.woff2", "fonts/lexend.woff2", "fonts/plus-jakarta-sans.woff2", "fonts/plus-jakarta-sans-italic.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSIE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
