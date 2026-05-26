const cacheName = 'meu-app-v1';
const filesToCache = [
  './index.html',
  './style.css',
  './script.js',
  './manifest.json'
];

// Instala o service worker e faz o cache dos arquivos
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(cacheName).then(cache => cache.addAll(filesToCache))
  );
});

// Serve os arquivos do cache quando estiver offline
self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(response => response || fetch(e.request))
  );
});