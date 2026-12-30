/* ============================================================
   The page's side of the service worker (worker/service-worker.js): registering it and noticing new versions.
   Loaded by app-shell.js once the page has finished loading, so every page of the site registers the
   worker, not only the home page, and never in competition with the first stories for the network.

   How a deploy reaches the reader: the worker answers pages from the phone, so a page already open keeps the
   version it started with. The browser looks for a new worker at every page load; an installed app can stay
   open for days without one, so this file also asks when the reader comes back to it. The new version is
   then used from the next page on. Nothing reloads under the reader's eyes: a page that is about to replace
   its content anyway (pull to refresh, "show the new stories") calls isUpdateReady() and reloads instead.

   The worker used to live at /sw.js. Registering this address for the same scope replaces that one.
   ============================================================ */

/** Coming back to the app looks for a new version at most this often. */
const UPDATE_CHECK_MS = 30 * 60_000;

let updateReady = false;

/** True once a new version has taken over while this page was open. */
export function isUpdateReady() {
  return updateReady;
}

export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const { serviceWorker } = navigator;
  // Without a controller this is the first visit: the worker that takes over is not an update
  let hadController = Boolean(serviceWorker.controller);
  serviceWorker.addEventListener("controllerchange", () => {
    updateReady = hadController;
    hadController = true;
  });
  try {
    checkForUpdatesOnReturn(await serviceWorker.register("/service-worker"));
  } catch {
    // Private mode or storage full: Laurin works as a normal website
  }
}

function checkForUpdatesOnReturn(registration) {
  let lastCheck = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
    lastCheck = Date.now();
    // Offline: the next return tries again
    registration.update().catch(() => {});
  });
}
