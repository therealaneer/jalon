/* Service worker : fonctionnement hors ligne et rappels en arrière-plan */
importScripts('core.js');
var CACHE = 'jalon-v2';
var FILES = ['./', 'index.html', 'styles.css', 'core.js', 'app.js', 'manifest.webmanifest', 'fonts/fonts.css',
  'fonts/BigShouldersDisplay-600-latin.woff2', 'fonts/BigShouldersDisplay-600-latin-ext.woff2',
  'fonts/SchibstedGrotesk-400-latin.woff2', 'fonts/SchibstedGrotesk-400-latin-ext.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    var net = fetch(e.request).then(function (res) {
      if (res && res.ok && new URL(e.request.url).origin === location.origin) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
      return res;
    }).catch(function () { return r; });
    return r || net;
  }));
});
function runReminders() {
  return MD.get('kv', 'data').then(function (data) {
    if (!data) return;
    data.notified = data.notified || {};
    var due = MD.dueReminders(data), t = MD.today();
    var shows = due.slice(0, 6).map(function (r) { var m = MD.message(r); return self.registration.showNotification(m.title, { body: m.body, tag: r.item.id, icon: 'icons/icon-192.png', badge: 'icons/badge.png' }); });
    due.forEach(function (r) { data.notified[r.key] = t; });
    return Promise.all(shows).then(function () { if (due.length) return MD.put('kv', 'data', data); });
  });
}
self.addEventListener('periodicsync', function (e) { if (e.tag === 'rappels') e.waitUntil(runReminders()); });
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = e.notification.tag && e.notification.tag !== 'test' && e.notification.tag !== 'more' ? './#/item/' + e.notification.tag : './';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) { cs[i].navigate(url); return cs[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
