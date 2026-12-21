/* sw.js — Service Worker Mene (V19) */
const CACHE_VERSION = 'mene-v19';
const APP_SHELL = [
  './',
  './index.html',
  './aide.html',
  './style.css',
  './cv-core.js',
  './filaplomb.js',
  './script.js',
  './scriptAPN.js',
  './manifest.json',
  './icons/icone-512x512.png',
  './icons/icone-192x192.png',
  './icons/icone-152x152.png',
  './icons/icone-64x64.png',
  './images/logo.png'
];

/* Installation : mise en cache de l'app shell */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

/* Activation : suppression des anciens caches */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // OpenCV et autres ressources externes : réseau d'abord, cache en secours
  if (url.origin !== self.location.origin) {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        fetch(event.request)
          .then((response) => {
            cache.put(event.request, response.clone());
            return response;
          })
          .catch(() => cache.match(event.request))
      )
    );
    return;
  }

  // Navigations (index.html, aide.html) : réseau d'abord, pour servir
  // immédiatement la nouvelle version ; cache en secours si hors-ligne.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // Autres fichiers locaux : cache d'abord, réseau en secours (puis mise en cache)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});

/* Notification de mise à jour : prévient toutes les pages ouvertes */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
