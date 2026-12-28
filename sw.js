// Stroked app service worker.
// Pages, scripts and data always come from the network so riders see the latest
// events and sign-ins work as normal. The only things kept on the phone are the
// app icons, a small "you're offline" page shown when there is no signal, and the
// breakdown help list if the rider pressed Save on that page.
const CACHE = 'stroked-app-v1';
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/icons/icon-192.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('stroked-app-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  // Only page loads on this site are handled; everything else (Supabase,
  // Stripe, Turnstile, scripts, images) goes straight to the network untouched.
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).catch(async () => (new URL(request.url).pathname.replace(/\/$/, '') === '/breakdown-help' && await caches.match('/breakdown-help')) || caches.match(OFFLINE_URL)));
});
