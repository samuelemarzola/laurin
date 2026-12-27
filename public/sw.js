/* ============================================================
   Laurin's service worker
   Two jobs, nothing more:
   1. Make Laurin installable (browsers ask for a service worker before offering "Add to home screen").
   2. When the network is gone (a tunnel on the Brenner line, a valley without signal) show the last
      page and the last news seen, instead of the browser's error page.

   Strategy, by kind of request:
   - Pages, scripts, styles: network first, but only for SHELL_PATIENCE_MS: on a weak signal the app opens
     from the cache, as a native one would, while the answer still arrives and is stored for next time.
     On a normal connection a deploy is live on the next load.
   - API data: network first, the cache only when the network fails. News must not be silently old.
   - Fonts and icons: cache first. They never change under the same name (fonts are served immutable).
   - Images of the stories and logos: not handled here; the browser's HTTP cache already keeps them
     (/api/images and /api/logos answer with long, immutable cache headers).
   - Anything else (other sites, analytics, POST, the cron endpoints): not touched.
   ============================================================ */

/** Bump to drop every cache written by an older worker. */
const VERSION = "laurin-v4";
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE = `${VERSION}-data`;
/** API answers kept for offline use: enough for the home page, the town section and a few place pages. */
const DATA_ENTRIES = 40;
/** How long a page or script may wait for the network when a stored copy is at hand. */
const SHELL_PATIENCE_MS = 2000;
/**
 * After one request has run out of patience, the others are served from the cache at once for this long.
 * A page loads in steps (HTML, then styles and scripts, then their imports): without this each step would
 * wait its own two seconds. It also keeps one page load on one version of the files.
 */
const WEAK_SIGNAL_MS = 10_000;
let weakSignalUntil = 0;

/** What an offline first visit after install needs to draw the home page. */
const SHELL = [
  "/",
  "/styles.css",
  "/app.js",
  "/app-shell.js",
  "/launch.js",
  "/storage-keys.js",
  "/newsrooms.js",
  "/panorama.js",
  "/today.js",
  "/places.js",
  "/translate.js",
  "/rosengarten.js",
  "/fonts/fonts.css",
  "/logo.svg",
  "/manifest.webmanifest",
  "/redazioni.html",
  "/redazioni.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // One by one, so a single missing file cannot fail the whole install
      // no-cache: revalidate with the server, never copy a stale file out of the HTTP cache into this one
      await Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: "no-cache" }))));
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
    event.respondWith(networkFirst(event, { cacheName: DATA_CACHE, maxEntries: DATA_ENTRIES }));
  } else {
    event.respondWith(networkFirst(event, { cacheName: SHELL_CACHE, patienceMs: SHELL_PATIENCE_MS }));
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
 * The network's answer, stored for next time; when the network fails, the stored one. With `patienceMs`
 * the stored one also wins when the network takes longer than that. A page address never seen before
 * falls back to the home page, which then shows whatever news it has cached.
 */
async function networkFirst(event, { cacheName, maxEntries, patienceMs }) {
  const { request } = event;
  const cache = await caches.open(cacheName);
  const fromNetwork = fetchAndStore(request, cache, maxEntries);
  // Lets a late answer reach the cache even after the page has been served from it
  event.waitUntil(fromNetwork.catch(() => {}));

  const cached = await cache.match(request, { ignoreVary: true });
  try {
    if (!cached || !patienceMs) return await fromNetwork;
    if (Date.now() < weakSignalUntil) return cached;
    return await Promise.race([fromNetwork, giveUpAfter(patienceMs, cached, fromNetwork)]);
  } catch (error) {
    if (cached) return cached;
    if (request.mode === "navigate") {
      const home = await caches.match("/");
      if (home) return home;
    }
    throw error;
  }
}

/**
 * Hostinger's CDN rewrites the cache headers of styles and scripts to a week, so a plain fetch could hand
 * back last week's file from the browser's HTTP cache. Styles and scripts are asked with no-cache: the
 * browser revalidates with the server (a cheap 304 when nothing changed). Navigations already revalidate.
 */
function revalidating(request) {
  return request.mode === "navigate" ? request : new Request(request, { cache: "no-cache" });
}

async function fetchAndStore(request, cache, maxEntries) {
  const response = await fetch(revalidating(request));
  if (response.ok) {
    await cache.put(request, response.clone());
    if (maxEntries) trim(cache, maxEntries);
  }
  return response;
}

/** Resolves with the stored copy after `ms`. A network answer that came first makes this a no-op. */
async function giveUpAfter(ms, cached, fromNetwork) {
  let answered = false;
  fromNetwork.then(() => (answered = true), () => (answered = true));
  await new Promise((resolve) => setTimeout(resolve, ms));
  if (!answered) weakSignalUntil = Date.now() + WEAK_SIGNAL_MS;
  return cached;
}

/** Drops the oldest entries (Cache keeps insertion order) once there are more than `maxEntries`. */
async function trim(cache, maxEntries) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - maxEntries)).map((key) => cache.delete(key)));
}
