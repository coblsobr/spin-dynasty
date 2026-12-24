// Fourth & Forever service worker (template: tools/build_web.mjs fills in BUILD and writes web/sw.js).
// Every build gets its own cache holding the whole game, so the game always runs from one consistent
// build and works offline. When a new build is deployed the browser finds this file changed, installs
// the new build in the background, and the page reloads into it at the next calm moment (see src/hosting.js).
const BUILD = 'd894cf269a';
const CACHE = 'sd-' + BUILD;
const FILES = [
  './',
  'css/fonts.css',
  'css/app.css',
  'css/themes.css',
  'css/theme-fonts.css',
  'licenses.txt',
  'js/data.js',
  'js/app.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
];
const SCOPE = new URL(self.registration.scope);

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(new URL(f, SCOPE), { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sd-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const isIndex = req.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === SCOPE.pathname + 'index.html');
  const key = isIndex ? SCOPE.href : url.origin + url.pathname;
  e.respondWith(
    caches.open(CACHE).then((c) =>
      c.match(key).then((hit) => hit || fetch(req).catch(() => new Response('Offline', { status: 503, statusText: 'Offline' }))),
    ),
  );
});
