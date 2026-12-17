/* Nexus · service worker: cachea solo el shell (mismo origen). Nunca cachea APIs externas. */
const V = 'nexus-three-file-v6';
const SHELL = ['./', './index.html', './manifest.webmanifest', './sw.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // APIs externas: pasan sin tocar
  e.respondWith(
    fetch(e.request).then((r) => { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('./index.html')))
  );
});
