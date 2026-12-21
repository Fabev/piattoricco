// Service worker di PiattoRicco.
// Cambia VERSION a ogni pubblicazione: gli utenti vedranno «Nuova versione disponibile».
const VERSION = 'pr-2026-12-21-10';
const SHELL = `shell-${VERSION}`;
const RUNTIME = 'runtime-v1';

const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'icon.svg',
  'css/style.css',
  'js/app.js', 'js/engine.js', 'js/db.js', 'js/templates.js', 'js/config.js', 'js/pwa.js', 'js/avatars.js', 'js/formula.js', 'js/sha256.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];

// Librerie esterne a versione fissa: si possono tenere in cache.
const RUNTIME_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // App: prima la cache (si apre all'istante anche senza rete), poi la rete.
  if (url.origin === self.location.origin) {
    // Le navigazioni (anche con ?source=pwa o #/s/CODICE) aprono sempre la pagina unica.
    if (req.mode === 'navigate') {
      e.respondWith(caches.match('index.html', { cacheName: SHELL }).then(r => r || fetch(req)));
      return;
    }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
    return;
  }

  // SDK Firebase, font e QR: stale-while-revalidate. Le chiamate al database e all'auth passano dirette.
  if (RUNTIME_HOSTS.includes(url.hostname) && !url.pathname.includes('/identitytoolkit')) {
    e.respondWith(caches.open(RUNTIME).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
