/* Tartil service worker — network-first للصفحات، stale-while-revalidate للأصول */
var V = 'tartil-1798276738';
var CORE = ['/', '/favorites/', '/assets/site.css', '/assets/theme.css', '/assets/app.js'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(CORE).catch(function () {}); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  var isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0;
  if (isHTML) {
    e.respondWith(fetch(req).then(function (r) {
      var copy = r.clone();
      caches.open(V).then(function (c) { c.put(req, copy); });
      return r;
    }).catch(function () {
      return caches.match(req).then(function (m) { return m || caches.match('/'); });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (m) {
    var net = fetch(req).then(function (r) {
      if (r && r.ok) caches.open(V).then(function (c) { c.put(req, r.clone()); });
      return r;
    }).catch(function () { return m; });
    return m || net;
  }));
});
