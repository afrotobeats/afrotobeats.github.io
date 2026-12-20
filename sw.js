/* AFROTO Beats service worker.
   - Pre-caches the app shell so the site opens without a connection.
   - Pages: network first (fresh content whenever there is a connection), cache as fallback.
   - Images, scripts, styles: cache first, refreshed in the background.
   - Updates are safe: a new version waits, and the page asks the visitor before taking over.
*/
var VERSION = 'afrotobeats-v1';
var CORE_CACHE = VERSION + '-core';
var RUNTIME_CACHE = VERSION + '-runtime';
var RUNTIME_LIMIT = 80;
var NETWORK_TIMEOUT = 4000;

var CORE = [
  './',
  'index.html',
  'tracks.html',
  'booking.html',
  'reels.html',
  'role.html',
  'offline.html',
  'manifest.json',
  'banner.jpg',
  'preview.js',
  'release-catalogue.js',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'favicon-32.png',
  'favicon.ico'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CORE_CACHE).then(function (cache) {
      return Promise.all(
        CORE.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () {
            /* one missing file must not block the whole install */
          });
        })
      );
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CORE_CACHE && key !== RUNTIME_CACHE) return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* the page asks for the waiting version to take over */
self.addEventListener('message', function (event) {
  var data = event.data;
  if (!data) return;
  if (data === 'SKIP_WAITING' || (data.type && data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

function isCacheable(response) {
  return response && response.status === 200 && (response.type === 'basic' || response.type === 'default');
}

function trimRuntime(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= RUNTIME_LIMIT) return;
    return Promise.all(
      keys.slice(0, keys.length - RUNTIME_LIMIT).map(function (req) {
        return cache.delete(req);
      })
    );
  });
}

function networkFirst(request) {
  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      caches.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) resolve(cached);
        /* no cache yet: let the network finish and answer */
      });
    }, NETWORK_TIMEOUT);

    fetch(request).then(function (response) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (isCacheable(response)) {
        var copy = response.clone();
        caches.open(RUNTIME_CACHE).then(function (cache) {
          cache.put(request, copy).then(function () {
            trimRuntime(cache);
          });
        });
      }
      resolve(response);
    }).catch(function () {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      caches.match(request, { ignoreSearch: true }).then(function (cached) {
        resolve(cached || caches.match('offline.html'));
      });
    });
  });
}

function cacheFirst(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (cached) {
    if (cached) {
      fetch(request).then(function (response) {
        if (isCacheable(response)) {
          caches.open(RUNTIME_CACHE).then(function (cache) {
            cache.put(request, response).then(function () {
              trimRuntime(cache);
            });
          });
        }
      }).catch(function () {});
      return cached;
    }
    return fetch(request).then(function (response) {
      if (isCacheable(response)) {
        var copy = response.clone();
        caches.open(RUNTIME_CACHE).then(function (cache) {
          cache.put(request, copy).then(function () {
            trimRuntime(cache);
          });
        });
      }
      return response;
    }).catch(function () {
      return new Response('', { status: 504, statusText: 'Offline' });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.get('range')) return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.slice(-6) === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
