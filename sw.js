/* Service worker – makes the app open with no connection.
   App shell: network-first with a short timeout, so a new release reaches the phone
   when there is a connection, and the cached copy opens instantly when there is not.
   Google Fonts and the Firebase SDK: cache-first (a versioned URL never changes), so sync
   also starts with no connection.
   Bump VERSION on every release that changes a precached file. */
const VERSION = 'v8-avatars-1';
const SHELL = `shell-${VERSION}`;
const FONTS = 'fonts-v1';
const LIBS = 'libs-v1';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];
const NET_TIMEOUT_MS = 3000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('shell-') && k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

async function networkFirst(req, isPage) {
  const cache = await caches.open(SHELL);
  const net = fetch(req).then(res => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  });
  try {
    return await Promise.race([net, timeout(NET_TIMEOUT_MS)]);
  } catch (_) {
    const hit = await cache.match(req, { ignoreSearch: true }) || (isPage ? await cache.match('./index.html') : undefined);
    if (hit) { net.catch(() => {}); return hit; }
    return net; // nothing cached yet: wait for the network after all
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
      e.respondWith(networkFirst(req, true));
    } else {
      e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || networkFirst(req, false)));
    }
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req, FONTS));
    return;
  }
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(cacheFirst(req, LIBS));
  }
  // Everything else (maps, external sites, Firestore traffic) goes straight to the network.
});
