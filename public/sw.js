/* ============================================================
   Laurin's service worker
   Two jobs, nothing more:
   1. Make Laurin installable (browsers ask for a service worker before offering "Add to home screen").
   2. When the network is gone (a tunnel on the Brenner line, a valley without signal) show the last
      page and the last news seen, instead of the browser's error page.

   Strategy, by kind of request:
   - Pages, scripts, styles, API data: network first, the cache only when the network fails. A deploy is
     live on the next load; nobody is stuck on yesterday's code.
   - Fonts and icons: cache first. They never change under the same name (fonts are served immutable).
   - Images of the stories and logos: not handled here; the browser's HTTP cache already keeps them
     (/api/images and /api/logos answer with long, immutable cache headers).
   - Anything else (other sites, analytics, POST, the cron endpoints): not touched.
   ============================================================ */

/** Bump to drop every cache written by an older worker. */
const VERSION = "laurin-v2";
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE = `${VERSION}-data`;
/** API answers kept for offline use: enough for the home page, the town section and a few place pages. */
const DATA_ENTRIES = 40;

/** What an offline first visit after install needs to draw the home page. */
const SHELL = [
  "/",
  "/styles.css",
  "/app.js",
  "/newsrooms.js",
  "/panorama.js",
  "/today.js",
  "/places.js",
  "/translate.js",
  "/rosengarten.js",
  "/fonts/fonts.css",
  "/logo.svg",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // One by one, so a single missing file cannot fail the whole install
      await Promise.allSettled(SHELL.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => !name.startsWith(VERSION)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/cron") || url.pathname.startsWith("/api/images/") || url.pathname.startsWith("/api/logos/")) return;

  if (url.pathname.startsWith("/fonts/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  } else if (url.pathname.startsWith("/api/")) {
    event.respondWith(networkFirst(request, DATA_CACHE, DATA_ENTRIES));
  } else {
    event.respondWith(networkFirst(request, SHELL_CACHE));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(SHELL_CACHE)).put(request, response.clone());
  return response;
}

/**
 * The network's answer, stored for next time; when the network fails, the stored one. A page address
 * never seen before falls back to the home page, which then shows whatever news it has cached.
 */
async function networkFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
      if (maxEntries) trim(cache, maxEntries);
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const home = await caches.match("/");
      if (home) return home;
    }
    throw error;
  }
}

/** Drops the oldest entries (Cache keeps insertion order) once there are more than `maxEntries`. */
async function trim(cache, maxEntries) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - maxEntries)).map((key) => cache.delete(key)));
}
