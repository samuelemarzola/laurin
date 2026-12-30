/* ============================================================
   The app shell: what makes the installed Laurin behave like a native app.
   Loaded by every page, active only when Laurin runs from the home screen of a touch device: in a
   browser tab, and in a desktop install, the site keeps its web navigation.

   It adds:
   - a tab bar at the bottom, within reach of the thumb;
   - pull to refresh, which iPhone does not offer to installed apps;
   - a direction for the transition between pages (deeper slides in, back slides out);
   - a line above the tabs while the phone is offline.
   On every page, app or not, it also shows the page progress and registers the service worker (pwa.js).

   Everything it styles hangs from the `is-app` class on <html> (section "App shell" in styles.css).
   The script is render-blocking (blocking="render" in each <head>), so the bar is there from the first
   paint of every page instead of popping in. Keep it small, and free of imports that are not.
   ============================================================ */

import { PLACE_KEY, SKY_KEY } from "./storage-keys.js";

const TEXT = {
  it: { tabs: "Sezioni di Laurin", news: "Notizie", search: "Cerca", place: "Paese", newsrooms: "Redazioni", offline: "Sei offline: vedi le ultime notizie salvate" },
  de: { tabs: "Bereiche von Laurin", news: "News", search: "Suche", place: "Ort", newsrooms: "Redaktionen", offline: "Du bist offline: gespeicherte Nachrichten" },
};

const uiLanguage = navigator.language?.toLowerCase().startsWith("de") ? "de" : "it";
const text = TEXT[uiLanguage];

/** Lucide line icons (ISC licence), the same family as the rest of the site. */
const ICONS = {
  news: '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>',
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  place: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  newsrooms: '<path d="M3 21h18"/><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
};

/** Launched from the home screen, on any device. */
export function isRunningAsApp() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

/** iPhone and iPad (iPadOS reports itself as a Mac, but with touch). */
export function isAppleMobile() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Launched from the home screen of a phone or tablet: the only case where the shell is active. */
export const isTouchApp = isRunningAsApp() && window.matchMedia("(pointer: coarse)").matches;

/* ---------- Tabs ---------- */

function savedPlace() {
  try {
    return localStorage.getItem(PLACE_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * The tabs are plain links, so they work from any page. `href` is a function because the place tab
 * depends on a choice the reader can change while the page is open: with a town chosen it opens the
 * town's own page, without one it leads to the picker on the home page.
 */
const TABS = [
  { id: "news", href: () => "/" },
  { id: "search", href: () => "/?cerca=1" },
  { id: "place", href: () => (savedPlace() ? `/luogo/${savedPlace()}` : "/?paese=1") },
  { id: "newsrooms", href: () => "/redazioni.html" },
];

/** What the current page can do by itself, without a navigation. Filled by app.js through connectPage. */
let page = { openTab: () => false, refresh: () => location.reload() };

/**
 * Lets a page answer the shell.
 * - `openTab(id)` returns true when the page showed that tab itself, false to follow the tab's link.
 * - `refresh()` reloads the page's content and resolves when it is on screen.
 */
export function connectPage(handlers) {
  page = { ...page, ...handlers };
}

/**
 * On the home page "Paese" does not navigate: it scrolls to the "Il tuo paese" section. The tab is then
 * the one the reader is in while that section crosses the middle of the screen, so tapping it lights it
 * and scrolling away hands the light back to "Notizie".
 */
function isPlaceInView() {
  const place = document.getElementById("place");
  if (!place || place.hidden) return false;
  const { top, bottom } = place.getBoundingClientRect();
  const middle = window.innerHeight / 2;
  return top <= middle && bottom >= middle;
}

/**
 * Keeps the lit tab in step with the scroll on the home page. The observed area is the middle line of the
 * screen (both margins at -50%), so the browser calls back only when the section crosses it: measuring the
 * section on every frame would cost time exactly while the page is moving.
 */
function followScroll() {
  const place = document.getElementById("place");
  if (location.pathname !== "/" || !place) return;
  new IntersectionObserver(syncTabs, { rootMargin: "-50% 0px" }).observe(place);
}

/** The tab the reader is in, or undefined on pages that belong to none (privacy, legal notes…). */
function currentTab() {
  const search = document.getElementById("search");
  if (search && !search.hidden) return "search";
  if (location.pathname === "/") return isPlaceInView() ? "place" : "news";
  if (location.pathname.startsWith("/luogo/")) return "place";
  if (location.pathname === "/redazioni.html") return "newsrooms";
  return undefined;
}

/** Marks the current tab. Pages call it when they change what is on screen without a navigation. */
export function syncTabs() {
  const current = currentTab();
  for (const link of document.querySelectorAll(".tab-bar__tab")) {
    if (link.dataset.tab === current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

/** A short tick under the finger. Android only: iPhone gives web apps no access to its haptics. */
function tick() {
  navigator.vibrate?.(8);
}

/**
 * Back to the top with a glide, always, as the native iPhone apps do when their bar is tapped, even with
 * Reduce Motion on: the reader asked for this movement with a tap, and a jump would lose their place.
 * Used by the tabs ("Notizie" and the tab you are in) and by "show the new stories".
 */
export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/** Tapping the tab you are in goes back to its top, as in every native app. */
function onTabClick(event, tab) {
  tick();
  if (page.openTab(tab.id)) {
    event.preventDefault();
    syncTabs();
    return;
  }
  const target = new URL(tab.href(), location.origin);
  if (target.pathname === location.pathname && target.search === location.search) {
    event.preventDefault();
    scrollToTop();
    return;
  }
  // The place may have changed since the link was drawn
  event.currentTarget.href = target.href;
}

function svgIcon(name, className) {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
}

function mountTabBar() {
  const bar = document.createElement("nav");
  bar.className = "tab-bar";
  bar.setAttribute("aria-label", text.tabs);

  const offline = document.createElement("p");
  offline.className = "tab-bar__offline";
  offline.setAttribute("role", "status");
  bar.append(offline);

  for (const tab of TABS) {
    const link = document.createElement("a");
    link.className = "tab-bar__tab";
    link.href = tab.href();
    link.dataset.tab = tab.id;
    link.innerHTML = `${svgIcon(tab.id, "tab-bar__icon")}<span>${text[tab.id]}</span>`;
    link.addEventListener("click", (event) => onTabClick(event, tab));
    bar.append(link);
  }
  document.body.append(bar);
  syncTabs();
  followScroll();
  watchConnection(offline);
}

function watchConnection(message) {
  const update = () => {
    document.documentElement.classList.toggle("is-offline", !navigator.onLine);
    message.textContent = navigator.onLine ? "" : text.offline;
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
}

/* ---------- Pull to refresh ---------- */

/** How far the indicator has to come down before letting go refreshes, in pixels. */
const PULL_THRESHOLD = 64;
/** The indicator never goes past this, however long the pull. */
const PULL_LIMIT = 92;
/** The finger travels further than the indicator, which gives the pull its weight. */
const PULL_RESISTANCE = 0.45;
/** A refresh from a fast network still shows the spinner long enough to be read as one. */
const MIN_REFRESH_MS = 600;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The listeners are passive and never cancel the touch: scrolling stays with the system. The app turns off
 * the elastic bounce (overscroll-behavior in styles.css), so the page stays put and the indicator comes
 * down over it.
 */
function mountPullToRefresh() {
  const indicator = document.createElement("div");
  indicator.className = "pull";
  indicator.setAttribute("aria-hidden", "true");
  indicator.innerHTML = svgIcon("refresh", "pull__icon");
  document.body.append(indicator);

  let start = null;
  let distance = 0;
  let isRefreshing = false;

  const moveTo = (pixels) => {
    distance = pixels;
    indicator.style.setProperty("--pull", `${pixels}px`);
    indicator.style.setProperty("--pull-progress", String(Math.min(1, pixels / PULL_THRESHOLD)));
  };

  const release = () => {
    start = null;
    indicator.classList.remove("is-pulling", "is-armed");
    moveTo(0);
  };

  const refresh = async () => {
    start = null;
    isRefreshing = true;
    indicator.classList.remove("is-pulling", "is-armed");
    indicator.classList.add("is-refreshing");
    moveTo(PULL_THRESHOLD);
    try {
      await Promise.all([page.refresh(), wait(MIN_REFRESH_MS)]);
    } finally {
      isRefreshing = false;
      indicator.classList.remove("is-refreshing");
      release();
    }
  };

  document.addEventListener("touchstart", (event) => {
    const canPull = !isRefreshing && event.touches.length === 1 && window.scrollY <= 0;
    start = canPull ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!start) return;
    const down = event.touches[0].clientY - start.y;
    const across = Math.abs(event.touches[0].clientX - start.x);
    // A sideways swipe (the source chips) or a normal scroll is not a pull
    if (event.touches.length > 1 || window.scrollY > 0 || (distance === 0 && across > Math.abs(down))) {
      release();
      return;
    }
    const wasArmed = distance >= PULL_THRESHOLD;
    indicator.classList.add("is-pulling");
    moveTo(Math.min(PULL_LIMIT, Math.max(0, down * PULL_RESISTANCE)));
    const isArmed = distance >= PULL_THRESHOLD;
    // Lime and a pop once past the threshold (styles.css): letting go now refreshes
    indicator.classList.toggle("is-armed", isArmed);
    if (!wasArmed && isArmed) tick();
  }, { passive: true });

  document.addEventListener("touchend", () => {
    if (!start) return;
    if (distance >= PULL_THRESHOLD) refresh();
    else release();
  }, { passive: true });
  document.addEventListener("touchcancel", () => { if (start) release(); }, { passive: true });
}

/* ---------- Transitions between pages ---------- */

const LAST_PATH_KEY = "laurin-last-path";
/** The tabs' own pages are the first level; every other page is opened from one of them. */
const TOP_LEVEL = /^\/(redazioni\.html|luogo\/[^/]+\/?)?$/;

/** "push" towards a deeper page, "pop" on the way back, "switch" between pages of the same level. */
function transitionType(from, to) {
  const wasTop = TOP_LEVEL.test(from);
  const isTop = TOP_LEVEL.test(to);
  if (wasTop === isTop) return "switch";
  return isTop ? "pop" : "push";
}

/**
 * The browser animates between two pages by itself (@view-transition, inline in each <head>); this only names
 * the direction. The path is remembered in sessionStorage because `navigation.activation`, the
 * standard way to know the previous page, is missing from part of the phones in use.
 */
function nameTransitions() {
  window.addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(LAST_PATH_KEY, location.pathname);
    } catch {
      // Storage unavailable: the pages cross-fade
    }
  });
  window.addEventListener("pagereveal", (event) => {
    // A page restored by Back keeps the tab it was left on, which a click may have changed
    syncTabs();
    if (!event.viewTransition) return;
    try {
      const from = sessionStorage.getItem(LAST_PATH_KEY);
      if (from) event.viewTransition.types?.add(transitionType(from, location.pathname));
    } catch {
      // Storage unavailable: the pages cross-fade
    }
  });
}

/* ---------- iPhone status bar ---------- */

/** Below this difference per channel (of 255) two skies look the same: not worth a repaint of the status bar. */
const VISIBLE_SKY_STEP = 5;

const colorChannels = (color) => color.match(/\d+/g).slice(0, 3).map(Number);

function looksLike(color, other) {
  const channels = colorChannels(other);
  return colorChannels(color).every((value, index) => Math.abs(value - channels[index]) < VISIBLE_SKY_STEP);
}

/**
 * iOS 26 ignores theme-color in a home-screen app: it paints the status bar with the opaque fixed element at
 * the top edge of the page, else with the body's paper, and samples again whenever a fixed element is added
 * or removed (a strip shown for a moment only flashes: its removal brings the paper back).
 * So a strip in the sky's colour stays at the top for good: over the sky masthead it cannot be seen, and
 * elsewhere it is the sky's edge under the status bar, which follows the sky, never the theme or the page.
 * iOS repaints the bar late and with a fade of its own, so the colour should change as rarely as possible:
 * every page has the same strip, and a sky that moved by an invisible step keeps the one it has.
 * The strip alone is not enough: at every page change WebKit forgets its colour, even for an equal one, and
 * until it has read the new strip (0.1 to 0.3 seconds) the bar shows the page's own background. So here that is
 * the sky too: `has-sky-canvas` (styles.css) puts it on <html> and paints the paper on a layer above it.
 * A new colour is a new strip, added before the old one leaves, because iOS does not see a colour change on
 * an element already there. A fixed height (12px, styles.css), not the safe-area inset: with the default status
 * bar that inset is 0, and WebKit ignores an element with no height.
 */
export function tintIosStatusBar(color) {
  if (!color || !isRunningAsApp() || !isAppleMobile()) return;
  document.documentElement.classList.add("has-sky-canvas");
  const old = document.querySelector(".status-tint");
  const strip = document.createElement("div");
  strip.className = "status-tint";
  strip.setAttribute("aria-hidden", "true");
  strip.style.backgroundColor = color;
  if (old && looksLike(old.style.backgroundColor, strip.style.backgroundColor)) return;
  document.body.append(strip);
  old?.remove();
}

/** Android's status bar reads theme-color; the legal pages have no such tag of their own. */
function setThemeColor(color) {
  if (!document.querySelector('meta[name="theme-color"]')) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = color;
}

/**
 * The installed app has one top on every page: status bar and masthead in the sky the home page last painted in
 * this session, there from the first frame. styles.css colours the masthead once <html> carries `data-sky`.
 */
function wearSavedSky() {
  try {
    const sky = JSON.parse(sessionStorage.getItem(SKY_KEY));
    if (!sky) return;
    for (const [name, color] of Object.entries(sky.colors)) document.documentElement.style.setProperty(name, color);
    document.documentElement.dataset.sky = sky.tone;
    setThemeColor(sky.colors["--sky-zenith"]);
    tintIosStatusBar(sky.colors["--sky-zenith"]);
  } catch {
    // Storage unavailable or unreadable: pages keep their own masthead, the home page paints its sky by itself
  }
}

/* ---------- Page progress ----------
   A thin bar at the top that starts the moment a link to another page is tapped, races to about 70% and then
   creeps, until the next page replaces this one. The wait is the same; it feels shorter because the tap is
   answered at once instead of after the network. Active on every page, in the browser and in the app. */

/** The next page is already on its way: links that open elsewhere, or that only move within this page, are not. */
function leavesForAnotherPage(event, link) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (link.target && link.target !== "_self") return false;
  if (link.hasAttribute("download")) return false;
  const target = new URL(link.href, location.href);
  if (target.origin !== location.origin) return false;
  return target.pathname !== location.pathname || target.search !== location.search;
}

function mountPageProgress() {
  const bar = document.createElement("div");
  bar.className = "page-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  // Bubble phase, after the tabs and the page have had their say: a click they handled stays on this page
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (link && leavesForAnotherPage(event, link)) bar.classList.add("is-loading");
  });
  // Back to a page kept in memory (the Back gesture): its bar must not still be running
  window.addEventListener("pageshow", () => bar.classList.remove("is-loading"));
}

/** After the load event: neither this download nor the worker's own delays the first stories. */
function registerServiceWorkerAfterLoad() {
  const register = async () => (await import("./pwa.js")).registerServiceWorker();
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

mountPageProgress();
registerServiceWorkerAfterLoad();

if (isTouchApp) {
  document.documentElement.classList.add("is-app");
  wearSavedSky();
  mountTabBar();
  mountPullToRefresh();
  nameTransitions();
}
