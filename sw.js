/* Service worker untuk Absensi Santri TPQ Tarbiyatul Aulaad. Naikkan VERSI tiap ubah berkas. */
var VERSI = 'tpq-absensi-v6';
var BERKAS = ['./', 'index.html', 'style.css', 'app.js', 'tema.css', 'ikon.svg', 'manifest.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(BERKAS); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n !== VERSI; }).map(function (n) { return caches.delete(n); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.hostname === 'script.google.com' || url.hostname.endsWith('.googleusercontent.com')) {
    return;
  }
  e.respondWith(
    caches.match(e.request).then(function (r) {
      return r || fetch(e.request).then(function (res) {
        if (res.ok && url.origin === location.origin) {
          var k = res.clone();
          caches.open(VERSI).then(function (c) { c.put(e.request, k); });
        }
        return res;
      });
    }).catch(function () { return caches.match('index.html'); })
  );
});
