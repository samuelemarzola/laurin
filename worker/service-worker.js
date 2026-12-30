/* ============================================================
   Laurin's service worker, served by Node at /service-worker (src/api/service-worker.ts)
   It is not in public/ on purpose: Hostinger's web server answers the files in there by itself, with a week
   of cache, and this script must always arrive fresh and with its version filled in.

   Three jobs:
   1. Make Laurin installable (browsers ask for a service worker before offering "Add to home screen").
   2. Open the app at once: pages, styles and scripts come from the phone, not from the network.
   3. When the network is gone or too weak (a tunnel on the Brenner line, a valley without signal) show
      the last news seen, and say so, instead of an endless wait or the browser's error page.

   Strategy, by kind of request:
   - The shell (pages, styles, scripts, fonts, icons): cache first. No page contains news, only the frame
     around them, so a stored page is never old news. It is safe because VERSION changes by itself with
     every deploy that touches a file: the browser compares this script at each page load, and a new
     version downloads the whole shell again before it takes over. A page load never mixes two versions.
     The download asks for "/app.js?v=<version>": the CDN ignores no-cache and may hold last week's
     "/app.js", but it cannot have a copy of an address nobody asked for before.
   - API data: network first. The stored answer is used only when the network fails, the server is down or
     newsPatienceMs runs out, and it carries SAVED_AT_HEADER so the page can say how old it is.
     News must not be silently old.
   - Images of the stories and logos: not handled here; the browser's HTTP cache already keeps them
     (/api/images and /api/logos answer with long cache headers).
   - Anything else (other sites, analytics, POST, the cron endpoints, RSS): not touched.

   On localhost the shell is network first, so a change to a file in public/ shows on the next reload.
   To try the real behaviour locally, open http://127.0.0.1:3000 instead.
   ============================================================ */

/** Replaced by the server with a hash of the files in public/ (src/api/service-worker.ts). */
const VERSION = "__LAURIN_VERSION__";
const SHELL_CACHE = `laurin-shell-${VERSION}`;
/** Pages of single towns: too many to download in advance, kept once opened. */
const PLACES_CACHE = `laurin-places-${VERSION}`;
/** Without the version in its name: a deploy must not throw away the news saved for offline reading. */
const DATA_CACHE = "laurin-data-1";
const CURRENT_CACHES = [SHELL_CACHE, PLACES_CACHE, DATA_CACHE];

const MAX_PLACE_PAGES = 20;
/** API answers kept for offline use: enough for the home page, the town section and a few place pages. */
const MAX_DATA_ENTRIES = 40;
/** Tells the page that an answer is a stored one, and when the server had given it. Read in app.js. */
const SAVED_AT_HEADER = "x-laurin-saved-at";

const IS_DEVELOPMENT = self.location.hostname === "localhost";
const OFFLINE_PAGE = "/offline.html";

/** Everything needed to open any page without network. src/pwa.test.ts checks that no import is missing. */
const SHELL = [
  "/",
  OFFLINE_PAGE,
  "/redazioni.html",
  "/come-funziona.html",
  "/per-le-testate.html",
  "/privacy.html",
  "/cookie.html",
  "/note-legali.html",
  "/styles.css",
  "/fonts/fonts.css",
  "/fonts/bricolage-grotesque-normal-latin.woff2",
  "/fonts/schibsted-grotesk-normal-latin.woff2",
  "/fonts/unbounded-normal-latin.woff2",
  "/app.js",
  "/app-shell.js",
  "/pwa.js",
  "/launch.js",
  "/storage-keys.js",
  "/newsrooms.js",
  "/panorama.js",
  "/today.js",
  "/places.js",
  "/translate.js",
  "/rosengarten.js",
  "/redazioni.js",
  "/come-funziona.js",
  "/insights.js",
  "/per-le-testate.js",
  "/logo.svg",
  "/icons/icon-192.png",
  "/manifest.webmanifest",
];
const SHELL_PATHS = new Set(SHELL);

/** Requests this worker never answers. */
const UNTOUCHED = ["/api/images/", "/api/logos/", "/api/cron"];

/* ---------- Install and activate ---------- */

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await skipWorkerForImages(event);
      const cache = await caches.open(SHELL_CACHE);
      // All or nothing: half a shell would mix files of two versions. If one download fails the old version
      // stays in charge and the browser tries again at the next page load.
      const files = await Promise.all(SHELL.map(download));
      await Promise.all(files.map((file, index) => cache.put(SHELL[index], file)));
      await self.skipWaiting();
    })(),
  );
});

/** One file of this version of the shell, past the CDN and the browser's own cache (see the top of the file). */
async function download(path) {
  const response = await fetch(new Request(`${path}?v=${VERSION}`, { cache: "no-cache" }));
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response;
}

/**
 * Where the browser supports it (Chrome), images go straight to the network without waking this worker:
 * a page has dozens of them. Elsewhere the fetch handler lets them through, with the same result.
 */
async function skipWorkerForImages(event) {
  if (!event.addRoutes) return;
  try {
    await event.addRoutes(
      ["/api/images/*", "/api/logos/*"].map((pathname) => ({ condition: { urlPattern: new URLPattern({ pathname }) }, source: "network" })),
    );
  } catch {
    // An early version of the API with another signature: only the shortcut is lost
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => !CURRENT_CACHES.includes(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

/* ---------- Requests ---------- */

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (UNTOUCHED.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (url.pathname.startsWith("/api/")) event.respondWith(newsFirstFromNetwork(event));
  else if (request.mode === "navigate") event.respondWith(openPage(event, url.pathname));
  else if (isShellFile(url.pathname)) event.respondWith(fromShell(url.pathname));
});

function isShellFile(path) {
  return SHELL_PATHS.has(path) || path.startsWith("/fonts/") || path.startsWith("/icons/");
}

/**
 * The shell is stored by path alone: "/?cerca=1" and "/?lang=de" are the same page, whose script reads the
 * rest of the address by itself.
 */
async function openPage(event, path) {
  if (SHELL_PATHS.has(path)) return fromShell(path);
  if (path.startsWith("/luogo/")) return openPlacePage(event);
  return fetch(event.request).catch(() => caches.match(OFFLINE_PAGE));
}

/** The stored file; the network when it is not stored (or during development), keeping a copy. */
async function fromShell(path) {
  const cache = await caches.open(SHELL_CACHE);
  const stored = await cache.match(path, { ignoreVary: true });
  if (stored && !IS_DEVELOPMENT) return stored;
  try {
    const response = await download(path);
    await cache.put(path, response.clone());
    return response;
  } catch (error) {
    if (stored) return stored;
    throw error;
  }
}

/**
 * A town's page is the home page with its own title: once opened it is kept until the next deploy. Offline,
 * a town never opened before gets the home page, whose script reads the town from the address.
 */
async function openPlacePage(event) {
  const cache = await caches.open(PLACES_CACHE);
  const stored = await cache.match(event.request, { ignoreVary: true, ignoreSearch: true });
  if (stored && !IS_DEVELOPMENT) return stored;
  try {
    return await fetchAndStore(event.request, cache, MAX_PLACE_PAGES);
  } catch {
    return stored ?? caches.match("/");
  }
}

/* ---------- News ---------- */

/**
 * How long a request for data may wait for the network when a stored answer is at hand, in milliseconds.
 * Too short and readers on a slow but working network see old news; too long and the app looks frozen in
 * a tunnel. Without a stored answer only NETWORK_DEADLINE_MS applies: there is nothing else to show.
 */
function newsPatienceMs(url) {
  // TODO(human): choose the patience by kind of data (url.pathname), instead of one value for everything
  return 4000;
}

/**
 * A request still unanswered after this long is dropped. On a dying signal it would stay open for minutes,
 * and the browser makes every new request for the same address queue behind it: the news would not come
 * back even once the network has.
 */
const NETWORK_DEADLINE_MS = 20_000;

async function newsFirstFromNetwork(event) {
  const cache = await caches.open(DATA_CACHE);
  const request = new Request(event.request, { cache: "no-cache", signal: AbortSignal.timeout(NETWORK_DEADLINE_MS) });
  const fromNetwork = fetchAndStore(request, cache, MAX_DATA_ENTRIES);
  // Lets a late answer reach the cache even after the stored one has been served
  event.waitUntil(fromNetwork.catch(() => {}));

  const stored = await cache.match(event.request, { ignoreVary: true });
  if (!stored) return fromNetwork;
  const outOfPatience = new Promise((resolve) => setTimeout(resolve, newsPatienceMs(new URL(event.request.url)), null));
  const answer = await Promise.race([fromNetwork, outOfPatience]).catch(() => null);
  // A server error counts as no answer: while the app restarts after a deploy the saved news are better
  return answer && answer.status < 500 ? answer : markAsSaved(stored);
}

function markAsSaved(stored) {
  const headers = new Headers(stored.headers);
  headers.set(SAVED_AT_HEADER, stored.headers.get("date") ?? "");
  return new Response(stored.body, { status: stored.status, statusText: stored.statusText, headers });
}

/* ---------- Helpers ---------- */

async function fetchAndStore(request, cache, maxEntries) {
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trim(cache, maxEntries);
  }
  return response;
}

/** Drops the oldest entries (Cache keeps insertion order) once there are more than `maxEntries`. */
async function trim(cache, maxEntries) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - maxEntries)).map((key) => cache.delete(key)));
}
