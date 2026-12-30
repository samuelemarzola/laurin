import { mountPanorama } from "./panorama.js";
import { mountRosengarten } from "./rosengarten.js";
import { mountToday } from "./today.js";
import { NEWSROOM_TEXT, createLogo, fillNewsroomCount, createNewsroom, initials, labelWithIcon, tagOutbound } from "./newsrooms.js";
import { mountTranslator } from "./translate.js";
import { connectPage, isRunningAsApp, isTouchApp, scrollToTop, syncTabs } from "./app-shell.js";
import { endLaunch } from "./launch.js";
import { isUpdateReady } from "./pwa.js";
import { PLACE_TEXT, fromPlace, loadPlaces, mountPlacePicker, placeFromPath, placeLink, primaryPlace, readSavedPlace } from "./places.js";

const PAGE_SIZE = 30;
const STORAGE_KEY = "news-filters";
const THEME_KEY = "theme";
/** Ultim'ora fills the second row of the front: three cards, the same size as the three above. */
const LATEST_COUNT = 3;
const CLOCK_TICK_MS = 60_000;
const FRESH_CHECK_MS = 3 * 60_000;
const IMAGE_WIDTHS = [320, 480, 640, 960, 1280, 1600, 1920];
/* Rendered widths of each slot, so the browser picks a sharp source on retina screens too */
const IMAGE_SIZES = {
  lead: "(min-width: 82rem) 500px, (min-width: 62rem) 36vw, calc(100vw - 32px)",
  wide: "(min-width: 82rem) 880px, (min-width: 48rem) 64vw, calc(100vw - 32px)",
  medium: "(min-width: 82rem) 440px, (min-width: 48rem) 34vw, calc(100vw - 32px)",
  card: "(min-width: 82rem) 330px, (min-width: 48rem) 33vw, calc(100vw - 32px)",
  thumb: "76px",
};
/** Narrower photos are icons or thumbnails: they would look grainy, so the story shows as a text card. */
const MIN_IMAGE_WIDTH = 200;
/** Headlines longer than this get a smaller size in the big slots and a full-text tooltip when clamped. */
const LONG_TITLE = 70;
const VERY_LONG_TITLE = 110;
const VISIBLE_SOURCES = 8;
/**
 * Newsroom cards shown before "Mostra tutte": two rows of three on a wide screen, three on a phone, where
 * each card is a full row. The section used to show 24 and took several screens; the number of outlets is
 * still said in full in its head ("28 redazioni"). Keep in sync with styles.css (.newsroom-grid).
 */
const VISIBLE_NEWSROOMS = { wide: 6, narrow: 3 };
const NARROW_NEWSROOMS = window.matchMedia("(max-width: 39.99rem)");
/** Local topics get a column each on the home page; "mondo" closes the section as a compact list. */
const LOCAL_TOPICS = ["cronaca", "politica", "economia", "societa", "cultura", "sport"];
const TOPICS = [...LOCAL_TOPICS, "mondo"];
const TOPIC_STORIES = 4;
const WORLD_STORIES = 6;
const SECOND_COUNT = 2;

const translations = {
  it: {
    ...NEWSROOM_TEXT.it,
    ...PLACE_TEXT.it,
    searchOpen: "Cerca tra le notizie",
    searchLabel: "Cerca tra le notizie",
    searchPlaceholder: "Cerca: Brennero, Sinner, A22…",
    searchSubmit: "Cerca",
    searchClose: "Chiudi",
    searchResults: (query) => `Notizie con «${query}»`,
    clearSearch: "Togli la ricerca",
    searchRss: "Segui con RSS",
    skipToFeed: "Vai alle notizie",
    languageFilter: "Lingua delle notizie",
    allLanguages: "Tutte",
    topicsTitle: "Attorno a te, tema per tema",
    topicsNav: "Vai al tema",
    topic_cronaca: "Cronaca",
    topic_politica: "Politica",
    topic_economia: "Economia e lavoro",
    topic_societa: "Società, scuola e salute",
    topic_cultura: "Cultura e tempo libero",
    topic_sport: "Sport",
    topic_mondo: "Italia e mondo",
    moreOnTopic: "Tutto il tema",
    readOn: (name) => `Leggi su ${name}`,
    introCounted: (count) => `Le notizie di ${count} redazioni dell'Alto Adige, in un posto solo. Ogni titolo ti porta alla fonte: leggila lì, è così che il giornalismo locale vive.`,
    introText: "Le notizie di tutte le redazioni dell'Alto Adige, in un posto solo. Ogni titolo ti porta alla fonte: leggila lì, è così che il giornalismo locale vive.",
    introLink: "Il motivo",
    panoramaLabel: "Il Catinaccio in questo momento",
    todayTitle: "Oggi in Alto Adige",
    topicsNote: "I temi sono assegnati in automatico dalla sezione della testata e dalle parole del titolo: ogni tanto una notizia può finire nel posto sbagliato.",
    pledge1Action: "Scopri le redazioni",
    pledge2Action: "Leggi le notizie in ladino",
    shareSite: "Condividi Laurin",
    shareText: "Le notizie dell'Alto Adige da tutte le redazioni locali, in un posto solo.",
    linkCopied: "Link copiato",
    missionTitle: "Dietro ogni titolo c'è qualcuno che è andato a vedere",
    missionBody: "Laurin mette in un unico posto il lavoro di tutte le redazioni dell'Alto Adige, perché chi ci vive, soprattutto chi è giovane, sappia cosa succede nella sua città, nella sua valle, nel suo comune. Nessuna notizia viene riscritta: ognuna si legge sul sito di chi l'ha scritta.",
    pledge1Title: "Leggi alla fonte.",
    pledge1Body: "Ogni clic va alla testata: è così che il giornalismo locale resta in piedi.",
    pledge2Title: "Allarga lo sguardo.",
    pledge2Body: "La stessa storia raccontata in italiano, tedesco e ladino, da redazioni diverse.",
    pledge3Title: "Fai la tua parte.",
    pledge3Body: "Parlane con chi ti sta intorno e condividi quello che leggi: una comunità informata decide meglio.",
    newsroomsMore: (count) => `Mostra tutte le redazioni (+${count})`,
    newsroomsLess: "Mostra meno redazioni",
    streamTitle: "Tutto, minuto per minuto",
    topicFilter: (name) => `Stai guardando solo: ${name}`,
    clearTopic: "Togli il filtro",
    frontTitle: "Le ultime",
    coveredBy: (count) => `Ne parlano ${count} testate`,
    latest: "Ultim'ora",
    sources: "Fonti",
    showAllSources: "Mostra tutte",
    allSelected: (total) => (total > 0 ? `tutte e ${total}` : "tutte"),
    selectedCount: (count) => (count === 1 ? "1 scelta" : `${count} scelte`),
    loadMore: "Carica altre notizie",
    loading: "Caricamento delle notizie…",
    loadedCount: (count) => (count === 1 ? "1 notizia caricata" : `${count} notizie caricate`),
    emptyTitle: "Qui tutto tace",
    emptyBody: "Con questi filtri non c'è niente degli ultimi giorni. Allarga un po' il giro.",
    clearLanguage: "Mostra tutte le lingue",
    clearSources: "Mostra tutte le fonti",
    loadError: "Le notizie non si sono caricate. Controlla la connessione e riprova.",
    savedNews: (when) => `Le ultime notizie non arrivano: vedi quelle salvate (${when}).`,
    retry: "Riprova",
    endOfFeed: "Fine. Sei in pari con tutto quello che è uscito negli ultimi giorni.",
    freshStories: (count) => (count === 1 ? "1 notizia fresca" : `${count} notizie fresche`),
    freshAction: "Mostra",
    newTabHint: "si apre sul sito della testata, in una nuova scheda",
    today: "Oggi",
    yesterday: "Ieri",
    justNow: "adesso",
    minutesAgo: (minutes) => `${minutes} min fa`,
    footerStatement: "Informati. Fatti un'idea. Partecipa.",
    sourcesMore: (count) => `+${count} altre`,
    marqueeTitle: "Titoli in corsa",
    marqueePause: "Ferma il nastro dei titoli",
    marqueePlay: "Fai ripartire il nastro dei titoli",
    installTitle: "Laurin sul telefono",
    installAction: "Installa",
    installClose: "Non ora",
    installTextAndroid: "Aprila dalla schermata Home come un'app, anche senza rete.",
    installTextIos: "Tocca Condividi, poi «Aggiungi alla schermata Home».",
    installTextInApp: "Per installarla, apri questa pagina in Safari dal menu ⋯ dell'app.",
    blockList: "In breve",
    alsoOn: "Anche su",
    blockRow: "Da vedere",
    sourcesLess: "Mostra meno",
    footerAbout: "Laurin è il re leggendario del Catinaccio: la sua maledizione dimenticò il tramonto, e da allora le Dolomiti si accendono di rosa. L'obiettivo è accendere la stessa luce sulle notizie di casa.",
    footerDisclaimer: "Laurin è un aggregatore indipendente e non è una testata giornalistica: non produce né modifica notizie. Titoli, brevi estratti, immagini e marchi appartengono ai rispettivi editori e rimandano sempre all'articolo originale. I temi sono assegnati in automatico e possono contenere errori; per l'esattezza dei contenuti fa fede la fonte.",
    legalNav: "Informazioni legali",
    privacyLink: "Privacy policy",
    cookieLink: "Cookie policy",
    legalLink: "Note legali",
    newsroomsLink: "Tutte le redazioni",
    creditsBy: "Progettato e sviluppato da",
    creditsRole: "Web Developer",
    footerPublishers: "Sei una testata e vuoi segnalare qualcosa, o chiedere la rimozione di un contenuto?",
    contactUs: "Scrivi una mail",
    themeToLight: "Passa al tema chiaro",
    themeToDark: "Passa al tema scuro",
  },
  de: {
    ...NEWSROOM_TEXT.de,
    ...PLACE_TEXT.de,
    searchOpen: "In den Nachrichten suchen",
    searchLabel: "In den Nachrichten suchen",
    searchPlaceholder: "Suche: Brenner, Sinner, A22…",
    searchSubmit: "Suchen",
    searchClose: "Schließen",
    searchResults: (query) => `Nachrichten mit „${query}“`,
    clearSearch: "Suche entfernen",
    searchRss: "Per RSS folgen",
    skipToFeed: "Zu den Nachrichten",
    languageFilter: "Sprache der Nachrichten",
    allLanguages: "Alle",
    topicsTitle: "Rund um dich, Thema für Thema",
    topicsNav: "Zum Thema",
    topic_cronaca: "Chronik",
    topic_politica: "Politik",
    topic_economia: "Wirtschaft und Arbeit",
    topic_societa: "Gesellschaft, Schule und Gesundheit",
    topic_cultura: "Kultur und Freizeit",
    topic_sport: "Sport",
    topic_mondo: "Italien und die Welt",
    moreOnTopic: "Das ganze Thema",
    readOn: (name) => `Weiterlesen bei ${name}`,
    introCounted: (count) => `Die Nachrichten von ${count} Südtiroler Redaktionen an einem Ort. Jede Schlagzeile führt zur Quelle: Lies sie dort, so bleibt der Lokaljournalismus am Leben.`,
    introText: "Die Nachrichten aller Südtiroler Redaktionen an einem Ort. Jede Schlagzeile führt zur Quelle: Lies sie dort, so bleibt der Lokaljournalismus am Leben.",
    introLink: "Der Grund",
    panoramaLabel: "Der Rosengarten in diesem Moment",
    todayTitle: "Heute in Südtirol",
    topicsNote: "Die Themen werden automatisch aus der Rubrik des Mediums und den Wörtern der Schlagzeile zugeordnet: Ab und zu landet eine Meldung am falschen Platz.",
    pledge1Action: "Die Redaktionen entdecken",
    pledge2Action: "Nachrichten auf Ladinisch lesen",
    shareSite: "Laurin teilen",
    shareText: "Südtirols Nachrichten aus allen lokalen Redaktionen an einem Ort.",
    linkCopied: "Link kopiert",
    missionTitle: "Hinter jeder Schlagzeile steht jemand, der hingeschaut hat",
    missionBody: "Laurin bringt die Arbeit aller Redaktionen Südtirols an einen Ort, damit alle, die hier leben, vor allem die Jungen, wissen, was in ihrer Stadt, ihrem Tal, ihrer Gemeinde passiert. Nichts wird umgeschrieben: Jede Nachricht liest du auf der Seite derer, die sie geschrieben haben.",
    pledge1Title: "Lies an der Quelle.",
    pledge1Body: "Jeder Klick geht an das Medium: So bleibt Lokaljournalismus am Leben.",
    pledge2Title: "Schau über den Tellerrand.",
    pledge2Body: "Dieselbe Geschichte auf Deutsch, Italienisch und Ladinisch, von verschiedenen Redaktionen.",
    pledge3Title: "Mach mit.",
    pledge3Body: "Sprich mit den Menschen um dich herum und teile, was du liest: Eine informierte Gemeinschaft entscheidet besser.",
    newsroomsMore: (count) => `Alle Redaktionen zeigen (+${count})`,
    newsroomsLess: "Weniger Redaktionen zeigen",
    streamTitle: "Alles, Minute für Minute",
    topicFilter: (name) => `Du siehst nur: ${name}`,
    clearTopic: "Filter entfernen",
    frontTitle: "Das Neueste",
    coveredBy: (count) => `${count} Medien berichten`,
    latest: "Gerade eben",
    sources: "Quellen",
    showAllSources: "Alle anzeigen",
    allSelected: (total) => (total > 0 ? `alle ${total}` : "alle"),
    selectedCount: (count) => `${count} gewählt`,
    loadMore: "Weitere Nachrichten laden",
    loading: "Nachrichten werden geladen…",
    loadedCount: (count) => (count === 1 ? "1 Nachricht geladen" : `${count} Nachrichten geladen`),
    emptyTitle: "Hier ist es still",
    emptyBody: "Mit diesen Filtern gibt es aus den letzten Tagen nichts. Mach den Kreis etwas größer.",
    clearLanguage: "Alle Sprachen anzeigen",
    clearSources: "Alle Quellen anzeigen",
    loadError: "Die Nachrichten konnten nicht geladen werden. Prüfe die Verbindung und versuche es erneut.",
    savedNews: (when) => `Neue Nachrichten kommen gerade nicht an: Du siehst den gespeicherten Stand (${when}).`,
    retry: "Erneut versuchen",
    endOfFeed: "Das war alles. Du bist bei allem aus den letzten Tagen auf dem Laufenden.",
    freshStories: (count) => (count === 1 ? "1 frische Meldung" : `${count} frische Meldungen`),
    freshAction: "Anzeigen",
    newTabHint: "öffnet die Seite des Mediums in einem neuen Tab",
    today: "Heute",
    yesterday: "Gestern",
    justNow: "gerade eben",
    minutesAgo: (minutes) => `vor ${minutes} Min.`,
    footerStatement: "Informier dich. Bild dir eine Meinung. Mach mit.",
    sourcesMore: (count) => `+${count} weitere`,
    marqueeTitle: "Schlagzeilen im Lauf",
    marqueePause: "Schlagzeilen-Laufband anhalten",
    marqueePlay: "Schlagzeilen-Laufband fortsetzen",
    installTitle: "Laurin auf dem Handy",
    installAction: "Installieren",
    installClose: "Nicht jetzt",
    installTextAndroid: "Öffne sie vom Startbildschirm wie eine App, auch ohne Netz.",
    installTextIos: "Tippe auf Teilen, dann auf „Zum Home-Bildschirm“.",
    installTextInApp: "Zum Installieren öffne diese Seite über das ⋯-Menü der App in Safari.",
    blockList: "Kurz notiert",
    alsoOn: "Auch bei",
    blockRow: "Im Bild",
    sourcesLess: "Weniger anzeigen",
    footerAbout: "Laurin ist der sagenhafte König des Rosengartens: Sein Fluch vergaß die Dämmerung, und seitdem glühen die Dolomiten rosa. Das Ziel: dasselbe Licht auf die Nachrichten von zuhause werfen.",
    footerDisclaimer: "Laurin ist ein unabhängiger Nachrichtenaggregator und kein journalistisches Medium: Es erstellt und verändert keine Nachrichten. Titel, kurze Auszüge, Bilder und Marken gehören den jeweiligen Verlagen und verweisen immer auf den Originalartikel. Die Themen werden automatisch zugeordnet und können Fehler enthalten; maßgeblich ist die Quelle.",
    legalNav: "Rechtliche Hinweise",
    privacyLink: "Datenschutz",
    cookieLink: "Cookie-Richtlinie",
    legalLink: "Impressum und Hinweise",
    newsroomsLink: "Alle Redaktionen",
    creditsBy: "Konzept und Entwicklung:",
    creditsRole: "Web Developer",
    footerPublishers: "Du bist ein Medium und willst etwas mitteilen oder die Entfernung eines Inhalts verlangen?",
    contactUs: "Eine E-Mail schreiben",
    themeToLight: "Zum hellen Design wechseln",
    themeToDark: "Zum dunklen Design wechseln",
  },
};

const LANGUAGE_TAGS = { it: "IT", de: "DE", lld: "LLD" };


const uiLanguage = navigator.language?.toLowerCase().startsWith("de") ? "de" : "it";
const text = translations[uiLanguage];
const locale = uiLanguage === "de" ? "de-IT" : "it-IT";

const elements = {
  languageButtons: [...document.querySelectorAll(".language-switch__option")],
  sourcesList: document.getElementById("sources-list"),
  sourcesCount: document.getElementById("sources-count"),
  introText: document.querySelector('#intro [data-i18n="introText"]'),
  sourcesReset: document.getElementById("sources-reset"),
  sourcesMore: document.getElementById("sources-more"),
  feed: document.getElementById("feed"),
  front: document.getElementById("front"),
  lead: document.getElementById("lead"),
  seconds: document.getElementById("seconds"),
  topics: document.getElementById("topics"),
  topicNav: document.getElementById("topic-nav"),
  topicsGrid: document.getElementById("topics-grid"),
  world: document.getElementById("world"),
  worldList: document.getElementById("world-list"),
  worldMore: document.getElementById("world-more"),
  intro: document.getElementById("intro"),
  pledgeLanguage: document.getElementById("pledge-language"),
  pledgeShare: document.getElementById("pledge-share"),
  newsroomGrid: document.getElementById("newsroom-grid"),
  newsroomsCount: document.getElementById("newsrooms-count"),
  newsroomsMore: document.getElementById("newsrooms-more"),
  stream: document.getElementById("stream"),
  streamTopic: document.getElementById("stream-topic"),
  streamTopicLabel: document.getElementById("stream-topic-label"),
  streamTopicClear: document.getElementById("stream-topic-clear"),
  streamTitle: document.getElementById("stream-title"),
  streamSearch: document.getElementById("stream-search"),
  streamSearchLabel: document.getElementById("stream-search-label"),
  streamSearchClear: document.getElementById("stream-search-clear"),
  streamSearchRss: document.getElementById("stream-search-rss"),
  search: document.getElementById("search"),
  searchInput: document.getElementById("search-input"),
  searchToggle: document.getElementById("search-toggle"),
  searchClose: document.getElementById("search-close"),
  place: document.getElementById("place"),
  latestList: document.getElementById("latest-list"),
  groups: document.getElementById("feed-groups"),
  skeleton: document.getElementById("feed-skeleton"),
  status: document.getElementById("feed-status"),
  savedNote: document.getElementById("saved-note"),
  announcer: document.getElementById("feed-announcer"),
  loadMore: document.getElementById("load-more"),
  fresh: document.getElementById("fresh"),
  marquee: document.getElementById("marquee"),
  marqueeTrack: document.getElementById("marquee-track"),
  marqueeToggle: document.getElementById("marquee-toggle"),
  themeToggle: document.getElementById("theme-toggle"),
  cardTemplate: document.getElementById("card-template"),
};

/** Stories already on screen above the stream (front + topics): the stream doesn't repeat them. */
const shownIds = new Set();

const state = {
  language: "",
  topic: "",
  /** Free-text search (?q=): turns the page into a list of results */
  query: "",
  /** The municipality or district of a /luogo/<slug> page: every block on the page is about it */
  place: placeFromPath(),
  selectedSources: new Set(),
  sourceCount: 0,
  nextCursor: null,
  lastDayKey: null,
  newestPublishedAt: null,
  /** When the server had given the oldest stored answer on screen; null while everything is fresh */
  savedAt: null,
  requestId: 0,
};

/* ---------- i18n & storage ---------- */

function applyTranslations() {
  document.documentElement.lang = uiLanguage;
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const value = text[element.dataset.i18n];
    if (typeof value === "string") element.textContent = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-aria]")) {
    element.setAttribute("aria-label", text[element.dataset.i18nAria]);
  }
  for (const element of document.querySelectorAll("[data-i18n-placeholder]")) {
    element.placeholder = text[element.dataset.i18nPlaceholder];
  }
}

function readSavedFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    state.language = typeof saved.language === "string" ? saved.language : "";
    state.selectedSources = new Set(Array.isArray(saved.sources) ? saved.sources : []);
  } catch {
    // Storage unavailable: fall back to defaults
  }
}

function saveFilters() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ language: state.language, sources: [...state.selectedSources] }));
  } catch {
    // Storage unavailable: filters simply won't persist
  }
  writeFiltersToUrl();
}

function saveFiltersToStorageOnly() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ language: state.language, sources: [...state.selectedSources] }));
  } catch {
    // Storage unavailable
  }
}

/* Filters live in the URL too (?lang=de&fonti=stol,salto): shareable, and Back/Forward step through them */
const LANGUAGES = new Set(["it", "de", "lld"]);

function readFiltersFromUrl() {
  const params = new URLSearchParams(location.search);
  const topic = params.get("tema") ?? "";
  state.topic = TOPICS.includes(topic) ? topic : "";
  state.query = (params.get("q") ?? "").trim().slice(0, 100);
  if (!params.has("lang") && !params.has("fonti")) return false;
  const language = params.get("lang") ?? "";
  state.language = LANGUAGES.has(language) ? language : "";
  state.selectedSources = new Set((params.get("fonti") ?? "").split(",").map((slug) => slug.trim()).filter(Boolean));
  return true;
}

function filtersUrl() {
  const params = new URLSearchParams();
  if (state.language) params.set("lang", state.language);
  if (state.selectedSources.size > 0) params.set("fonti", [...state.selectedSources].join(","));
  if (state.topic) params.set("tema", state.topic);
  if (state.query) params.set("q", state.query);
  const query = params.toString().replaceAll("%2C", ",");
  return query ? `${location.pathname}?${query}` : location.pathname;
}

/** The filters in the address when the stories on screen were asked for. */
let shownSearch = location.search;

function writeFiltersToUrl() {
  const next = filtersUrl();
  if (next !== `${location.pathname}${location.search}`) history.pushState(null, "", next);
  shownSearch = location.search;
}

/**
 * Back and Forward between filters. A link to a section of this page (#newsrooms, #today) fires `popstate` too:
 * with the same filters there is nothing to reload, and emptying the page would stop its scroll halfway.
 */
function applyFiltersFromHistory() {
  if (location.search === shownSearch) return;
  shownSearch = location.search;
  if (!readFiltersFromUrl()) {
    state.language = "";
    state.selectedSources.clear();
  }
  for (const button of elements.languageButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === state.language));
  }
  for (const chip of elements.sourcesList.querySelectorAll(".chip")) {
    chip.setAttribute("aria-pressed", String(state.selectedSources.has(chip.dataset.slug)));
  }
  updateSourcesCount();
  reloadFeed();
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Set by the service worker on an answer that comes from the phone because the network did not deliver. */
const SAVED_AT_HEADER = "x-laurin-saved-at";

/** Stories, plus the moment they were saved when they are not fresh (null when they are). */
async function fetchArticles(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const savedAt = response.headers.has(SAVED_AT_HEADER) ? new Date(response.headers.get(SAVED_AT_HEADER)) : null;
  return { page: await response.json(), savedAt };
}

function announce(message) {
  elements.announcer.textContent = "";
  // A fresh text node after clearing makes screen readers repeat identical messages
  requestAnimationFrame(() => (elements.announcer.textContent = message));
}

/* ---------- Sources ---------- */


/** Full outlet logos (/logos/wordmarks/<slug>.*) by source slug, for the image placeholders. */
const wordmarks = new Map();
let sourcesRequest;

/**
 * /api/sources, requested once: the source chips, the newsroom cards and the image placeholders all
 * need it. The wordmark map is filled before anyone awaiting the request carries on.
 */
function requestSources() {
  sourcesRequest ??= fetchJson("/api/sources").then((sources) => {
    for (const source of sources) if (source.wordmarkUrl) wordmarks.set(source.slug, source.wordmarkUrl);
    return sources;
  });
  return sourcesRequest;
}

async function loadSources() {
  const sources = await requestSources();
  const withFeeds = sources.filter((source) => source.activeFeeds > 0);
  state.sourceCount = withFeeds.length;
  // Once the real number is known, the intro says it: "28 redazioni" weighs more than "tutte le redazioni"
  if (withFeeds.length > 0 && !state.place) elements.introText.textContent = text.introCounted(withFeeds.length);

  elements.sourcesList.replaceChildren(
    ...withFeeds.map((source) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const avatar = document.createElement("span");
      button.type = "button";
      button.className = "chip";
      button.dataset.slug = source.slug;
      button.setAttribute("aria-pressed", String(state.selectedSources.has(source.slug)));
      avatar.className = "chip__avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = initials(source.name);
      if (source.logoUrl) {
        avatar.classList.add("chip__avatar--logo");
        avatar.append(createLogo(source.logoUrl, () => avatar.classList.remove("chip__avatar--logo")));
      }
      button.append(avatar, source.name);
      button.addEventListener("click", () => toggleSource(source.slug, button));
      item.append(button);
      return item;
    }),
  );
  updateSourcesCount();
  updateSourcesMore();
  renderNewsrooms(withFeeds);
}

/** Desktop shows the first sources (plus any selected one) and folds the rest behind "+N altre". */
function updateSourcesMore() {
  const total = elements.sourcesList.childElementCount;
  const hidden = Math.max(0, total - VISIBLE_SOURCES);
  const collapsed = elements.sourcesList.dataset.collapsed === "true";
  elements.sourcesMore.hidden = hidden === 0;
  elements.sourcesMore.setAttribute("aria-expanded", String(!collapsed));
  elements.sourcesMore.textContent = collapsed ? text.sourcesMore(hidden) : text.sourcesLess;
}

function toggleSourcesMore() {
  const collapsed = elements.sourcesList.dataset.collapsed === "true";
  elements.sourcesList.dataset.collapsed = String(!collapsed);
  updateSourcesMore();
}

function toggleSource(slug, button) {
  const isSelected = !state.selectedSources.has(slug);
  if (isSelected) state.selectedSources.add(slug);
  else state.selectedSources.delete(slug);
  button.setAttribute("aria-pressed", String(isSelected));
  updateSourcesCount();
  saveFilters();
  reloadFeed();
}

function resetSources() {
  state.selectedSources.clear();
  for (const chip of elements.sourcesList.querySelectorAll(".chip")) chip.setAttribute("aria-pressed", "false");
  updateSourcesCount();
  saveFilters();
  reloadFeed();
}

function updateSourcesCount() {
  const count = state.selectedSources.size;
  elements.sourcesCount.textContent = count === 0 ? text.allSelected(state.sourceCount) : text.selectedCount(count);
  elements.sourcesReset.hidden = count === 0;
}

function selectLanguage(language) {
  state.language = language;
  for (const button of elements.languageButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === language));
  }
  saveFilters();
  return reloadFeed();
}

/* ---------- Feed loading ---------- */

function buildArticlesUrl(cursor = state.nextCursor, { topic = state.topic, limit = PAGE_SIZE, place = state.place, query = state.query } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (state.language) params.set("lang", state.language);
  if (state.selectedSources.size > 0) params.set("source", [...state.selectedSources].join(","));
  if (topic) params.set("category", topic);
  if (place) params.set("place", place);
  if (query) params.set("q", query);
  if (cursor) params.set("cursor", cursor);
  return `/api/articles?${params}`;
}

function reloadFeed() {
  stories.length = 0;
  state.nextCursor = null;
  state.lastDayKey = null;
  state.newestPublishedAt = null;
  state.savedAt = null;
  elements.groups.replaceChildren();
  elements.fresh.hidden = true;
  autoPagesLeft = AUTO_PAGES;
  shownIds.clear();
  return loadPage();
}

function setLoadingSkeleton(isLoading) {
  elements.skeleton.hidden = !isLoading;
  if (isLoading) elements.front.hidden = true;
}

async function loadPage() {
  const requestId = ++state.requestId;
  const isFirstPage = !state.nextCursor;
  elements.feed.setAttribute("aria-busy", "true");
  setLoadMoreBusy(true);
  clearStatus();
  if (isFirstPage) setLoadingSkeleton(true);

  try {
    const isReadingList = Boolean(state.topic || state.query);
    // The topics do not depend on the first page: asked together, they are there one round trip sooner
    const topicPages = isFirstPage && !isReadingList ? requestTopics() : null;
    // Place names and outlet logos arrive in parallel: cards need both (town tag, image placeholder)
    const [{ page, savedAt }] = await Promise.all([fetchArticles(buildArticlesUrl()), placesReady, requestSources().catch(() => null)]);
    if (requestId !== state.requestId) return;
    noteSavedAt(savedAt);

    let items = groupStories(page.items);
    if (isFirstPage) {
      state.newestPublishedAt = items[0]?.publishedAt ?? null;
      renderTopicFilter();
      renderPlaceHeadings();
      elements.intro.hidden = isReadingList;
      // CSS hides the home-page sections (weather, your town, the newsrooms) so the list comes right after the sources
      document.documentElement.toggleAttribute("data-reading-list", isReadingList);
      if (isReadingList) {
        // A single topic or a search is a reading list: no front page, no topic columns, just the stream
        elements.front.hidden = true;
        elements.topics.hidden = true;
        elements.place.hidden = true;
      } else {
        items = renderFront(items);
        // The front takes the placeholders' place in the same frame, and is on screen before the rest is built
        setLoadingSkeleton(false);
        mountPlaceSection();
        await nextPaint();
        // Topics come first so the stream below can leave out what they already show
        await renderTopics(topicPages, requestId);
        await nextPaint();
        if (requestId !== state.requestId) return;
      }
    }
    renderArticles(items.filter((article) => !shownIds.has(article.id)));

    state.nextCursor = page.nextCursor;
    elements.loadMore.hidden = !page.nextCursor;
    renderStatus(page);
    renderSavedNote();
    if (page.items.length > 0) announce(text.loadedCount(page.items.length));
  } catch {
    if (requestId !== state.requestId) return;
    renderError();
  } finally {
    if (requestId === state.requestId) {
      if (isFirstPage) setLoadingSkeleton(false);
      elements.feed.setAttribute("aria-busy", "false");
      setLoadMoreBusy(false);
      endFirstLoad();
    }
  }
}

/**
 * Lets the browser draw what is ready and answer a tap before the next piece of work. The home page is
 * hundreds of elements: built in one go they would freeze a slower phone for a moment.
 * A hidden page draws nothing and never gets its frame, so there it goes straight on.
 */
function nextPaint() {
  if (document.hidden) return Promise.resolve();
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

function setLoadMoreBusy(isBusy) {
  elements.loadMore.disabled = isBusy;
  elements.loadMore.setAttribute("aria-busy", String(isBusy));
}

/** The front's entrance plays once; after that, filters and refreshes swap content without replaying it. */
function endFirstLoad() {
  if (!document.documentElement.classList.contains("is-first-load")) return;
  setTimeout(() => document.documentElement.classList.remove("is-first-load"), 600);
}

/* ---------- News saved on the phone ---------- */

/** After showing saved news, how soon to ask again whether the network is back. */
const SAVED_RETRY_MS = 10_000;

/** Several answers make a page: its age is that of the oldest one. */
function noteSavedAt(savedAt) {
  if (savedAt && (!state.savedAt || savedAt < state.savedAt)) state.savedAt = savedAt;
}

/** Old news are never shown as if they were new: a line above them says when they were saved. */
function renderSavedNote() {
  elements.savedNote.hidden = !state.savedAt;
  if (!state.savedAt) return;
  const isKnown = !Number.isNaN(state.savedAt.getTime());
  elements.savedNote.textContent = text.savedNews(isKnown ? formatClock(state.savedAt) : "?");
  retryWhileSaved();
}

let savedRetry;

/** One attempt at a time, until the news on screen are fresh again: the reader should not have to ask. */
function retryWhileSaved() {
  clearTimeout(savedRetry);
  savedRetry = setTimeout(checkForFreshStories, SAVED_RETRY_MS);
}

/* ---------- Status: end, empty, error ---------- */

function clearStatus() {
  elements.status.replaceChildren();
  elements.status.className = "feed__status";
}

function renderStatus(page) {
  const hasArticles = !elements.front.hidden || elements.groups.childElementCount > 0;
  if (!hasArticles) return renderEmpty();
  if (!page.nextCursor) elements.status.textContent = text.endOfFeed;
}

function statusButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button button--quiet";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderEmpty() {
  const title = document.createElement("p");
  const body = document.createElement("p");
  const actions = document.createElement("div");
  title.className = "notice__title";
  title.textContent = text.emptyTitle;
  body.className = "notice__body";
  body.textContent = text.emptyBody;
  actions.className = "notice__actions";
  if (state.language) actions.append(statusButton(text.clearLanguage, () => selectLanguage("")));
  if (state.selectedSources.size > 0) actions.append(statusButton(text.clearSources, resetSources));
  if (state.topic) actions.append(statusButton(text.clearTopic, clearTopic));

  elements.status.className = "feed__status notice";
  elements.status.replaceChildren(title, body, actions);
  announce(text.emptyTitle);
}

function renderError() {
  const body = document.createElement("p");
  body.className = "notice__body";
  body.textContent = text.loadError;
  const actions = document.createElement("div");
  actions.className = "notice__actions";
  actions.append(statusButton(text.retry, loadPage));

  elements.status.className = "feed__status notice notice--error";
  elements.status.replaceChildren(body, actions);
  elements.loadMore.hidden = true;
  announce(text.loadError);
}

/* ---------- Same story, several outlets ---------- */

/**
 * Agency stories reach several outlets with near-identical headlines. They become one card:
 * the newest copy leads, the others are listed as "Anche su". Matching is per language, on the
 * share of words two headlines have in common, and spans every page loaded so far.
 */
const SAME_STORY_THRESHOLD = 0.6;
const MIN_STORY_WORDS = 4;
const stories = [];

function headlineWords(title) {
  return new Set(
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((word) => word.length >= 3),
  );
}

function overlap(a, b) {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared++;
  return shared / (a.size + b.size - shared);
}

function findStory(article, words) {
  if (words.size < MIN_STORY_WORDS) return null;
  return stories.find((story) => story.language === article.language && story.words.size >= MIN_STORY_WORDS
    && overlap(words, story.words) >= SAME_STORY_THRESHOLD) ?? null;
}

/** Returns the articles that start a new story; copies are folded into the story they repeat. */
function groupStories(articles) {
  const fresh = [];
  for (const article of articles) {
    const words = headlineWords(article.title);
    const story = findStory(article, words);
    if (story) {
      const knownOutlet = story.lead.source.slug === article.source.slug
        || story.also.some((copy) => copy.source.slug === article.source.slug);
      if (!knownOutlet) {
        story.also.push(article);
        renderAlso(story);
      }
      continue;
    }
    const newStory = { language: article.language, words, lead: article, also: [], row: null };
    stories.push(newStory);
    article.story = newStory;
    fresh.push(article);
  }
  return fresh;
}

/** The "Anche su" row under a headline: one link per other outlet, logos included. */
function alsoRow(article, { logos = true } = {}) {
  const row = document.createElement("p");
  row.className = "also";
  row.hidden = true;
  if (!logos) row.dataset.logos = "false";
  if (article.story) {
    article.story.row = row;
    renderAlso(article.story);
  }
  return row;
}

function renderAlso(story) {
  const row = story.row;
  if (!row) return;
  if (story.also.length === 0) {
    row.hidden = true;
    return;
  }
  const label = document.createElement("span");
  label.className = "also__label";
  label.textContent = text.alsoOn;
  const links = story.also.map((copy) => {
    const link = document.createElement("a");
    link.className = "also__link";
    link.href = copy.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.translate = false;
    link.setAttribute("aria-describedby", "new-tab-hint");
    tagOutbound(link, copy.source.slug, copy.category);
    if (copy.source.logoUrl && row.dataset.logos !== "false") link.append(createLogo(copy.source.logoUrl));
    link.append(copy.source.name);
    return link;
  });
  row.replaceChildren(label, ...links);
  row.hidden = false;
}

/* ---------- Front page ---------- */

/** Fills lead + latest from the first page and returns the items left for the feed. */
function renderFront(items) {
  if (items.length === 0) {
    elements.front.hidden = true;
    return items;
  }

  // Stories with a real publication date lead; undated ones (time of first sight) fill in only if needed
  const dated = items.filter((article) => !article.publishedAtEstimated);
  const candidates = dated.length > 0 ? dated : items;
  // The front is about home: national and world agency copy only leads when there is nothing local
  const local = candidates.filter((article) => article.category !== "mondo");
  const pool = local.length >= 4 ? local : candidates;
  // Newest isn't most important. The one signal we have is how many newsrooms cover the same story:
  // a story several outlets picked up leads; otherwise the newest local story with a photo does.
  const recent = pool.slice(0, 15);
  const covered = recent.filter((article) => coverage(article) > 1).sort((a, b) => coverage(b) - coverage(a));
  const lead = covered[0] ?? recent.find((article) => article.imageUrl) ?? pool[0];
  const seconds = pickSeconds(pool, lead);
  const usedSources = new Set([lead, ...seconds].map((article) => article.source.slug));
  const latest = [];
  // Like a real front page: one story per outlet, so a big batch from one source can't fill it
  for (const article of pool) {
    if (latest.length === LATEST_COUNT) break;
    if (article === lead || seconds.includes(article) || usedSources.has(article.source.slug)) continue;
    usedSources.add(article.source.slug);
    latest.push(article);
  }
  for (const article of [...pool, ...items]) {
    if (latest.length === LATEST_COUNT) break;
    if (article !== lead && !seconds.includes(article) && !latest.includes(article)) latest.push(article);
  }

  renderLead(lead);
  elements.seconds.replaceChildren(...seconds.map(createSecond));
  elements.seconds.hidden = seconds.length === 0;
  // The ribbon carries what the front page leaves out: local stories first, then the rest
  const onFront = new Set([lead, ...seconds, ...latest]);
  renderMarquee([...new Set([...pool, ...candidates])].filter((article) => !onFront.has(article)).slice(0, 12));
  // Same card as the stories above: on landing every outlet gets a box of the same size
  elements.latestList.replaceChildren(...latest.map(createSecond));
  elements.front.hidden = false;
  const shown = [lead, ...seconds, ...latest];
  for (const article of shown) {
    if (article.story) article.story.shown = true;
    shownIds.add(article.id);
  }
  return items.filter((article) => !shown.includes(article));
}

/** How many different newsrooms are telling this story (in the pages loaded so far). */
function coverage(article) {
  const story = article.story;
  if (!story) return 1;
  return new Set([story.lead, ...story.also].map((copy) => copy.source.slug)).size;
}

/** Two stories beside the lead: with a photo, from other outlets, ideally on other topics. */
function pickSeconds(pool, lead) {
  const picks = [];
  const fits = (article, strict) =>
    article !== lead && article.imageUrl && !picks.includes(article)
    && ![lead, ...picks].some((other) => other.source.slug === article.source.slug)
    && (!strict || ![lead, ...picks].some((other) => other.category && other.category === article.category));
  for (const strict of [true, false]) {
    for (const article of pool.slice(0, 20)) {
      if (picks.length === SECOND_COUNT) return picks;
      if (fits(article, strict)) picks.push(article);
    }
  }
  return picks;
}

function createSecond(article) {
  const publishedAt = new Date(article.publishedAt);
  const item = document.createElement("li");
  item.className = `second card--${article.language}`;
  const media = document.createElement("div");
  media.className = "second__media";
  fillMedia(media, article, "medium");
  const title = document.createElement("h3");
  title.className = "second__title";
  title.lang = article.language;
  title.append(headlineLink("card__link", article));
  item.append(media, createMeta(article, publishedAt), title, readOn(article));
  return item;
}

/** "Leggi su STOL" with an outbound arrow: the outlet's name on the way out. The headline link already covers the click. */
function readOn(article) {
  const tag = document.createElement("span");
  tag.className = "read-on";
  tag.setAttribute("aria-hidden", "true");
  tag.translate = false;
  labelWithIcon(tag, text.readOn(article.source.name), "arrow-up-right");
  return tag;
}

/**
 * The headline ribbon under the Rosengarten: stories the front page leaves out. The list is rendered twice
 * for a seamless loop; the copy is hidden from assistive tech and the keyboard.
 */
function renderMarquee(articles) {
  if (articles.length < 4) {
    elements.marquee.hidden = true;
    return;
  }
  const buildItems = (isCopy) =>
    articles.map((article) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      item.className = `marquee__item marquee__item--${article.language}`;
      link.className = "marquee__link";
      link.href = article.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.lang = article.language;
      link.textContent = article.title;
      tagOutbound(link, article.source.slug, article.category);
      if (isCopy) {
        item.setAttribute("aria-hidden", "true");
        link.tabIndex = -1;
      } else {
        link.setAttribute("aria-describedby", "new-tab-hint");
      }
      item.append(link);
      return item;
    });
  elements.marqueeTrack.replaceChildren(...buildItems(false), ...buildItems(true));
  elements.marqueeTrack.style.setProperty("--marquee-duration", `${articles.length * 6}s`);
  elements.marquee.hidden = false;
}

function toggleMarquee() {
  const paused = elements.marqueeToggle.getAttribute("aria-pressed") !== "true";
  elements.marqueeToggle.setAttribute("aria-pressed", String(paused));
  elements.marqueeToggle.setAttribute("aria-label", paused ? text.marqueePlay : text.marqueePause);
  elements.marquee.dataset.paused = String(paused);
}

/** The link sits on the headline (a short accessible name); CSS stretches its hit area over the whole story. */
function headlineLink(className, article) {
  const link = document.createElement("a");
  link.className = className;
  link.href = article.url;
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-describedby", "new-tab-hint");
  link.textContent = article.title;
  if (article.title.length > LONG_TITLE) link.title = article.title;
  tagOutbound(link, article.source.slug, article.category);
  return link;
}


/** The lead's type is three times larger, so it shrinks from much shorter headlines on. */
const LEAD_LONG_TITLE = 45;
const LEAD_VERY_LONG_TITLE = 80;

function titleLength(article, long = LONG_TITLE, veryLong = VERY_LONG_TITLE) {
  if (article.title.length > veryLong) return "xlong";
  if (article.title.length > long) return "long";
  return null;
}

function renderLead(article) {
  const publishedAt = new Date(article.publishedAt);
  elements.lead.className = `lead lead--${article.language}`;
  const leadLength = titleLength(article, LEAD_LONG_TITLE, LEAD_VERY_LONG_TITLE);
  if (leadLength) elements.lead.classList.add(`lead--${leadLength}`);
  const parts = [];

  if (article.imageUrl) {
    const media = document.createElement("div");
    media.className = "lead__media";
    // The sticker only says something we know: how many newsrooms cover the story
    const outlets = coverage(article);
    if (outlets > 1) {
      const sticker = document.createElement("span");
      sticker.className = "sticker";
      sticker.textContent = text.coveredBy(outlets);
      media.append(sticker);
    }
    media.append(createImage(article, "lead", () => {
      media.remove();
      elements.lead.classList.add("lead--text");
    }));
    parts.push(media);
  } else {
    elements.lead.classList.add("lead--text");
  }

  const title = document.createElement("h3");
  title.className = "lead__title";
  title.lang = article.language;
  title.append(headlineLink("lead__link", article));
  parts.push(createMeta(article, publishedAt), title, alsoRow(article));

  if (article.summary) {
    const summary = document.createElement("p");
    summary.className = "lead__summary";
    summary.lang = article.language;
    summary.textContent = article.summary;
    parts.push(summary);
  }
  parts.push(readOn(article));
  elements.lead.replaceChildren(...parts);
}

/* ---------- Day groups, blocks & cards ---------- */

/**
 * Each day is laid out as a rhythm of editorial blocks instead of one uniform grid:
 * a feature (one big story + two), a column of headlines, a row of photos, headlines again.
 */
const BLOCK_CYCLE = ["feature", "list", "row", "list"];
const BLOCK_SIZE = { feature: 3, list: 6, row: 4 };

/** Within a day, no outlet appears more than twice in a row: big feeds can't bury small ones. */
function diversify(items) {
  const byDay = new Map();
  for (const article of items) {
    const key = new Date(article.publishedAt).toDateString();
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(article);
  }

  const result = [];
  for (const pool of byDay.values()) {
    const ordered = [];
    while (pool.length > 0) {
      const recent = ordered.slice(-2).map((article) => article.source.slug);
      const blocked = recent.length === 2 && recent[0] === recent[1] ? recent[0] : null;
      const index = pool.findIndex((article, position) => position < 10 && article.source.slug !== blocked);
      ordered.push(pool.splice(Math.max(index, 0), 1)[0]);
    }
    result.push(...ordered);
  }
  return result;
}

function renderArticles(articles) {
  for (const article of diversify(articles)) {
    const publishedAt = new Date(article.publishedAt);
    const dayKey = publishedAt.toDateString();
    if (dayKey !== state.lastDayKey) {
      appendDayGroup(publishedAt);
      state.lastDayKey = dayKey;
    }
    const group = elements.groups.lastElementChild;
    const block = currentBlock(group, Boolean(article.imageUrl));
    const isFirstInFeature = block.dataset.type === "feature" && block.childElementCount === 0;
    const variant = block.dataset.type === "feature" ? (isFirstInFeature ? "feature" : "medium") : block.dataset.type;
    block.append(createCard(article, publishedAt, variant));
  }
}

/** Returns a block with room for the next story; a photo block is never opened by a story without a photo. */
function currentBlock(group, hasImage) {
  const blocks = group.querySelector(".day__blocks");
  const last = blocks.lastElementChild?.querySelector(".block");
  if (last && last.childElementCount < BLOCK_SIZE[last.dataset.type]) return last;

  let step = Number(group.dataset.step ?? 0);
  let type = BLOCK_CYCLE[step % BLOCK_CYCLE.length];
  if (type !== "list" && !hasImage) {
    type = "list";
  } else {
    group.dataset.step = String(step + 1);
  }
  const wrap = document.createElement("div");
  wrap.className = `block-wrap block-wrap--${type}`;
  if (type !== "feature") {
    const label = document.createElement("h3");
    label.className = "block__label";
    label.textContent = type === "list" ? text.blockList : text.blockRow;
    wrap.append(label);
  }
  // Every other headline list sits on a full-colour panel
  if (type === "list") {
    const lists = Number(group.dataset.lists ?? 0) + 1;
    group.dataset.lists = String(lists);
    if (lists % 2 === 1) wrap.classList.add("block-wrap--panel");
  }
  const block = document.createElement("ul");
  block.className = `block block--${type}`;
  block.dataset.type = type;
  wrap.append(block);
  blocks.append(wrap);
  return block;
}

function appendDayGroup(date) {
  const section = document.createElement("section");
  const head = document.createElement("div");
  const heading = document.createElement("h2");
  const dateLabel = document.createElement("span");
  const blocks = document.createElement("div");

  section.className = "day";
  head.className = "day__head";
  heading.className = "day__title";
  heading.textContent = formatDay(date);
  dateLabel.className = "day__date";
  dateLabel.textContent = FORMATS.fullDate.format(date);
  blocks.className = "day__blocks";

  head.append(heading, dateLabel);
  section.append(head, blocks);
  elements.groups.append(section);
}

const IMAGE_SLOT = { feature: "wide", medium: "medium", row: "card", list: "thumb" };

function createCard(article, publishedAt, variant) {
  const fragment = elements.cardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".card");
  const link = fragment.querySelector(".card__link");
  const media = fragment.querySelector(".card__media");
  const title = fragment.querySelector(".card__title");
  const summary = fragment.querySelector(".card__summary");

  card.classList.add(`card--${variant}`, `card--${article.language}`);
  const cardLength = titleLength(article);
  if (cardLength) card.classList.add(`card--${cardLength}`);
  link.href = article.url;
  link.textContent = article.title;
  if (article.title.length > LONG_TITLE) link.title = article.title;
  tagOutbound(link, article.source.slug, article.category);
  fillMeta(fragment.querySelector(".meta"), article, publishedAt);
  title.lang = article.language;
  title.after(alsoRow(article));

  // Headline lists stay scannable: title, source and a small photo
  if (variant === "list") summary.remove();
  else {
    summary.textContent = article.summary ?? "";
    summary.lang = article.language;
  }

  if (variant === "list") {
    fillThumb(media, article);
  } else {
    fillMedia(media, article, IMAGE_SLOT[variant]);
  }
  if (variant !== "list" && article.source.logoUrl) {
    const brand = createLogo(article.source.logoUrl);
    brand.classList.add("card__brand");
    fragment.querySelector(".card__body").prepend(brand);
  }
  return fragment;
}

/** Resized WebP from our image endpoint; if it fails, the story becomes a text card. */
function createImage(article, slot, onError) {
  const image = document.createElement("img");
  const base = `/api/images/${article.id}`;
  image.className = "card__image";
  image.alt = "";
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";
  image.sizes = IMAGE_SIZES[slot];
  image.srcset = IMAGE_WIDTHS.map((width) => `${base}?w=${width} ${width}w`).join(", ");
  if (slot === "lead") {
    image.loading = "eager";
    image.fetchPriority = "high";
  } else {
    image.loading = "lazy";
  }

  // With srcset, naturalWidth is density-corrected (a 320px file shown at 96px reports 96), so the
  // "too small, would look grainy" check only makes sense for slots rendered wider than the threshold
  if (slot !== "thumb") {
    image.addEventListener("load", () => {
      if (image.naturalWidth > 0 && image.naturalWidth < MIN_IMAGE_WIDTH) onError();
    });
  }
  // Privacy: never fall back to the publisher's own image server, which would receive the reader's IP
  image.addEventListener("error", onError, { once: true });
  image.src = `${base}?w=${slot === "thumb" ? 320 : 640}`;
  return image;
}


/**
 * The story's photo, or a placeholder in its place when there is none or it fails to load. Every card keeps
 * its picture box, so a row of cards stays even (the same rule as the landing's equal boxes).
 */
function fillMedia(media, article, slot) {
  const showPlaceholder = () => media.replaceChildren(createPlaceholder(article));
  if (article.imageUrl) media.append(createImage(article, slot, showPlaceholder));
  else showPlaceholder();
}

/**
 * The small photo beside a headline. Without one, or if it fails to load, the box goes away and the title
 * takes the whole row: in a dense list a placeholder would only add noise.
 */
function fillThumb(media, article) {
  if (article.imageUrl) media.append(createImage(article, "thumb", () => media.remove()));
  else media.remove();
}

/**
 * No photo: Laurin's sky (the live one the panorama paints, via the --sky-* properties), a paper ridge,
 * and the outlet's full logo on a paper plate. The logo says whose story it is at a glance, the way a
 * photo would have; outlets without a logo file get their name in the display face instead.
 */
function createPlaceholder(article) {
  const placeholder = document.createElement("div");
  placeholder.className = "media-placeholder";
  placeholder.setAttribute("aria-hidden", "true");
  const plate = document.createElement("span");
  plate.className = "media-placeholder__plate";
  const showName = () => {
    plate.classList.add("media-placeholder__plate--name");
    plate.replaceChildren(article.source.name);
  };
  const wordmark = wordmarks.get(article.source.slug);
  if (wordmark) {
    const image = document.createElement("img");
    image.src = wordmark;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", showName, { once: true });
    plate.append(image);
  } else {
    showName();
  }
  placeholder.append(plate);
  return placeholder;
}

function createMeta(article, publishedAt, { logo = true } = {}) {
  const meta = document.createElement("p");
  meta.className = "meta";
  meta.append(document.createElement("span"), document.createElement("span"), document.createElement("time"));
  meta.children[0].className = "meta__source";
  meta.children[0].setAttribute("translate", "no");
  meta.children[1].className = "lang-tag";
  meta.children[2].className = "meta__time";
  fillMeta(meta, article, publishedAt, { logo });
  return meta;
}

function fillMeta(meta, article, publishedAt, { logo = true } = {}) {
  const tag = meta.querySelector(".lang-tag");
  const time = meta.querySelector(".meta__time");
  tag.classList.add(`lang-tag--${article.language}`);
  tag.textContent = LANGUAGE_TAGS[article.language] ?? article.language.toUpperCase();
  const source = meta.querySelector(".meta__source");
  source.textContent = article.source.name;
  if (logo && article.source.logoUrl) source.prepend(createLogo(article.source.logoUrl));
  appendPlace(meta, article);
  // No publisher date: showing "5 min fa" would be invented, so the time is left out
  if (article.publishedAtEstimated) return time.remove();
  time.dateTime = article.publishedAt;
  time.title = FORMATS.dateTime.format(publishedAt);
  time.textContent = formatTime(publishedAt);
}

/** The town a story is about, after source and language; left out on that town's own page, where it goes without saying. */
function appendPlace(meta, article) {
  if (primaryPlace(article.places) === state.place) return;
  const link = placeLink(article, text, uiLanguage);
  if (link) meta.append(link);
}

/* ---------- Places ---------- */

/** Place names arrive in parallel with the first page; a failure only means cards without a town. */
const placesReady = loadPlaces().catch(() => null);
/** Resolves once "Il tuo paese" is on the page; null until the home page mounts it. */
let placeSectionReady = null;

/** "Il tuo paese" on the home page: once, after the front page, so it can leave out what the front shows. */
function mountPlaceSection() {
  if (placeSectionReady || state.place) return;
  placeSectionReady = mountPlacePicker(elements.place, {
    text,
    uiLanguage,
    renderStory: createSecond,
    articlesUrl: (place) => buildArticlesUrl(null, { topic: "", query: "", place, limit: 24 }),
    isShown: (article) => shownIds.has(article.id),
  });
}

/** On a place page the intro and the stream's title name the place, with a way back to all of Alto Adige. */
function renderPlaceHeadings() {
  if (!state.place) return;
  const from = fromPlace(state.place, uiLanguage);
  if (!from) return;
  const back = document.createElement("a");
  back.className = "link intro__back";
  back.href = "/";
  back.textContent = text.placeBack;
  // Only the sentence changes: the translate toggle next to it stays
  elements.introText.textContent = text.placeIntro(from);
  elements.introText.append(" ", back);
  elements.streamTitle.textContent = text.placeStream(from);
  document.documentElement.dataset.place = state.place;
}

/* ---------- Topics ---------- */

function topicName(topic) {
  return text[`topic_${topic}`] ?? topic;
}

/** One request per topic, in parallel. Never rejects: a topic that fails is simply left out. */
function requestTopics() {
  return Promise.allSettled(TOPICS.map((topic) => fetchArticles(buildArticlesUrl(null, { topic, limit: 16 }))));
}

/** The topic columns; stories already on the front (or in another topic) are skipped. */
async function renderTopics(topicPages, requestId) {
  const results = await topicPages;
  if (requestId !== state.requestId) return;

  const shownWords = stories.filter((story) => story.shown).map((story) => story.words);
  const usedIds = new Set();
  const isRepeat = (article) => {
    if (usedIds.has(article.id)) return true;
    const words = headlineWords(article.title);
    return words.size >= MIN_STORY_WORDS && shownWords.some((other) => overlap(words, other) >= SAME_STORY_THRESHOLD);
  };
  const take = (article) => {
    usedIds.add(article.id);
    shownIds.add(article.id);
    shownWords.push(headlineWords(article.title));
  };

  const columns = [];
  const leadSources = new Set();
  TOPICS.forEach((topic, index) => {
    const result = results[index];
    if (result.status !== "fulfilled") return;
    noteSavedAt(result.value.savedAt);
    // Several outlets often cover the same story: one telling per column, or "HC Bozen" fills two of five rows
    const fresh = distinctStories(result.value.page.items.filter((article) => !article.publishedAtEstimated && !isRepeat(article)));
    // "Attorno a te": stories naming a South Tyrolean place come first, newest first within each group
    const pool = topic === "mondo" ? fresh : [...fresh.filter((article) => article.local), ...fresh.filter((article) => !article.local)];
    const count = topic === "mondo" ? WORLD_STORIES : TOPIC_STORIES;
    const picks = pickVaried(pool, count, topic !== "mondo", leadSources);
    if (picks.length < 2) return;
    leadSources.add(picks[0].source.slug);
    picks.forEach(take);
    columns.push({ topic, picks });
  });

  const local = columns.filter((column) => column.topic !== "mondo");
  const world = columns.find((column) => column.topic === "mondo");
  elements.topicsGrid.replaceChildren(...local.map(createTopicColumn));
  elements.topicNav.replaceChildren(...local.map(({ topic }) => {
    const link = document.createElement("a");
    link.className = "topic-nav__link";
    link.href = `#tema-${topic}`;
    link.textContent = topicName(topic);
    return link;
  }));
  elements.worldList.replaceChildren(...(world?.picks ?? []).map((article) => createTopicRow(article)));
  elements.world.hidden = !world;
  elements.topics.hidden = local.length === 0 && !world;
}

/**
 * Keeps the first telling of each story (the list is newest first): a later headline that shares most of its
 * words with one already kept is the same story from another outlet, or the same outlet's second feed.
 */
function distinctStories(items) {
  const kept = [];
  const keptWords = [];
  for (const article of items) {
    const words = headlineWords(article.title);
    const isSame = words.size >= MIN_STORY_WORDS && keptWords.some((other) => overlap(words, other) >= SAME_STORY_THRESHOLD);
    const isTwin = kept.some((other) => other.title.trim().toLowerCase() === article.title.trim().toLowerCase());
    if (isSame || isTwin) continue;
    kept.push(article);
    keptWords.push(words);
  }
  return kept;
}

/**
 * Up to `count` stories, one per outlet first so every newsroom gets its turn. The first one has a photo
 * if any does, preferably from an outlet that isn't already opening another topic.
 */
function pickVaried(pool, count, wantsPhoto, leadSources = new Set()) {
  const picks = [];
  const sources = new Set();
  if (wantsPhoto) {
    const photos = pool.slice(0, 12).filter((article) => article.imageUrl);
    const withPhoto = photos.find((article) => !leadSources.has(article.source.slug)) ?? photos[0];
    if (withPhoto) {
      picks.push(withPhoto);
      sources.add(withPhoto.source.slug);
    }
  }
  for (const article of pool) {
    if (picks.length === count) break;
    if (picks.includes(article) || sources.has(article.source.slug)) continue;
    sources.add(article.source.slug);
    picks.push(article);
  }
  for (const article of pool) {
    if (picks.length === count) break;
    if (!picks.includes(article)) picks.push(article);
  }
  return picks;
}

function createTopicColumn({ topic, picks }) {
  const column = document.createElement("article");
  column.className = `topic topic--${topic}`;
  column.id = `tema-${topic}`;
  column.setAttribute("aria-labelledby", `tema-${topic}-title`);

  const head = document.createElement("header");
  head.className = "topic__head";
  const title = document.createElement("h3");
  title.className = "topic__title";
  title.id = `tema-${topic}-title`;
  title.textContent = topicName(topic);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "topic__more";
  labelWithIcon(more, text.moreOnTopic, "arrow-right");
  more.setAttribute("aria-label", `${text.moreOnTopic}: ${topicName(topic)}`);
  more.addEventListener("click", () => selectTopic(topic));
  head.append(title, more);

  const [first, ...rest] = picks;
  const list = document.createElement("ul");
  list.className = "topic__list";
  list.append(createTopicLead(first), ...rest.map((article) => createTopicRow(article)));
  column.append(head, list);
  return column;
}

function createTopicLead(article) {
  const publishedAt = new Date(article.publishedAt);
  const item = document.createElement("li");
  item.className = `topic__lead card--${article.language}`;
  const media = document.createElement("div");
  media.className = "topic__media";
  fillMedia(media, article, "medium");
  item.append(media);
  const title = document.createElement("h4");
  title.className = "topic__headline";
  title.lang = article.language;
  title.append(headlineLink("card__link", article));
  item.append(createMeta(article, publishedAt), title, readOn(article));
  return item;
}

function createTopicRow(article) {
  const publishedAt = new Date(article.publishedAt);
  const item = document.createElement("li");
  item.className = `topic__row card--${article.language}`;
  const title = document.createElement("h4");
  title.className = "topic__row-title";
  title.lang = article.language;
  title.append(headlineLink("card__link", article));
  const thumb = document.createElement("div");
  thumb.className = "topic__thumb";
  item.append(createMeta(article, publishedAt), title, thumb);
  fillThumb(thumb, article);
  return item;
}

/** Scrolls to the stream once it has re-rendered (sections above may have appeared or gone) and moves focus there. */
function focusStream(target = elements.stream.querySelector(".section-head__title")) {
  elements.stream.scrollIntoView({ behavior: "auto", block: "start" });
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

async function selectTopic(topic) {
  state.topic = topic;
  saveFilters();
  await reloadFeed();
  focusStream(elements.streamTopicLabel);
}

async function clearTopic() {
  state.topic = "";
  saveFilters();
  await reloadFeed();
  focusStream();
}

function renderTopicFilter() {
  elements.streamTopic.hidden = !state.topic;
  if (state.topic) elements.streamTopicLabel.textContent = text.topicFilter(topicName(state.topic));
  elements.streamSearch.hidden = !state.query;
  if (state.query) {
    elements.streamSearchLabel.textContent = text.searchResults(state.query);
    // The same search as a feed: a free alert for a name, a road, a company
    const feed = new URLSearchParams({ q: state.query });
    if (state.place) feed.set("luogo", state.place);
    elements.streamSearchRss.href = `/rss.xml?${feed}`;
  }
}

/* ---------- Installable app ---------- */

/**
 * Install invitation.
 *
 * Chrome on Android fires `beforeinstallprompt`: the event is kept and the card's button replays it.
 * Safari on iPhone never offers an install prompt of its own, so the card explains the two taps
 * (Share, then Add to Home Screen) instead. The card stays away when Laurin already runs as an app,
 * on computers, and for good once the reader closes it or installs.
 */
const INSTALL_DISMISSED_KEY = "install-dismissed";
/** Seconds of reading before the card appears: it should not greet a reader who just arrived. */
const INSTALL_DELAY_MS = 12_000;

/** iPhone and iPad (iPadOS reports itself as a Mac, but with touch). */
function isAppleMobile() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * Browsers built into social apps (Instagram, Facebook, Messenger, LinkedIn, TikTok, Snapchat, Line)
 * cannot add a page to the home screen: the reader has to open it in Safari first. They name
 * themselves in the user agent. WhatsApp and Telegram usually open links in Apple's Safari view,
 * whose user agent is Safari's own, so they cannot be told apart; that view has its own Safari button.
 */
function isInAppBrowser() {
  return /FBAN|FBAV|FB_IAB|Instagram|Messenger|LinkedInApp|musical_ly|BytedanceWebview|Snapchat|Line\//i.test(navigator.userAgent);
}

function wasInstallDismissed() {
  try {
    return localStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberInstallDismissed() {
  try {
    localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
  } catch {
    /* Private mode: the card simply comes back next visit */
  }
}

/**
 * The card names the iPhone menu entries, which follow the phone's language, not the page's. The page
 * itself speaks Italian or German; a phone set to English gets the card in English so the words match
 * what the Share menu shows ("Add to Home Screen").
 */
const INSTALL_TEXT_EN = {
  installTitle: "Laurin on your phone",
  installAction: "Install",
  installClose: "Not now",
  installTextAndroid: "Open it from your home screen like an app, even offline.",
  installTextIos: "Tap Share, then \u201cAdd to Home Screen\u201d.",
  installTextInApp: "To install it, open this page in Safari from the app\u2019s \u22ef menu.",
};

function installStrings() {
  return navigator.language?.toLowerCase().startsWith("en") ? INSTALL_TEXT_EN : text;
}

/**
 * Pinch zoom off inside the installed app on iPhone, at the owner's request: Safari ignores
 * user-scalable=no, but still lets a page cancel its own gesture events. Only in the installed app:
 * in a Safari tab the reader keeps the zoom the browser promises.
 */
function lockZoomInInstalledApp() {
  if (!isRunningAsApp() || !isAppleMobile()) return;
  for (const type of ["gesturestart", "gesturechange"]) {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
}

function setUpInstallInvitation() {
  const card = document.getElementById("install");
  if (!card || isRunningAsApp() || wasInstallDismissed()) return;
  const action = document.getElementById("install-action");
  const message = document.getElementById("install-text");
  const strings = installStrings();
  if (strings === INSTALL_TEXT_EN) {
    document.getElementById("install-title").textContent = strings.installTitle;
    action.textContent = strings.installAction;
    document.getElementById("install-close").setAttribute("aria-label", strings.installClose);
  }
  const close = () => {
    card.hidden = true;
    rememberInstallDismissed();
  };
  const showLater = (body) => {
    message.textContent = body;
    setTimeout(() => { if (!wasInstallDismissed()) card.hidden = false; }, INSTALL_DELAY_MS);
  };

  document.getElementById("install-close").addEventListener("click", close);
  window.addEventListener("appinstalled", close);

  if (isAppleMobile()) {
    showLater(isInAppBrowser() ? strings.installTextInApp : strings.installTextIos);
    return;
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    action.hidden = false;
    action.onclick = async () => {
      event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === "accepted") close();
      else card.hidden = true;
    };
    showLater(strings.installTextAndroid);
  }, { once: true });
}

/* ---------- Search ---------- */

function openSearch() {
  elements.search.hidden = false;
  elements.searchToggle.setAttribute("aria-expanded", "true");
  elements.searchInput.value = state.query;
  // preventScroll: focusing must not scroll the page to the field either
  elements.searchInput.focus({ preventScroll: true });
  syncTabs();
}

function closeSearch() {
  elements.search.hidden = true;
  elements.searchToggle.setAttribute("aria-expanded", "false");
  elements.searchToggle.focus();
  syncTabs();
}

async function runSearch(query) {
  state.query = query.trim().slice(0, 100);
  state.topic = "";
  saveFilters();
  await reloadFeed();
  focusStream(state.query ? elements.streamSearchLabel : undefined);
}

async function clearSearch() {
  elements.searchInput.value = "";
  await runSearch("");
}

/* ---------- Newsrooms ---------- */

/** One card per outlet, the busiest first; the card itself is built in newsrooms.js. */
function renderNewsrooms(sources) {
  const sorted = [...sources].sort((a, b) => (b.articlesToday ?? 0) - (a.articlesToday ?? 0) || a.name.localeCompare(b.name));
  fillNewsroomCount(elements.newsroomsCount, text, sorted);
  elements.newsroomGrid.replaceChildren(
    ...sorted.map((source) => createNewsroom(source, { text, uiLanguage, onOnlySource: showOnlySource })),
  );
  updateNewsroomsMore();
}


function updateNewsroomsMore() {
  const visible = NARROW_NEWSROOMS.matches ? VISIBLE_NEWSROOMS.narrow : VISIBLE_NEWSROOMS.wide;
  const hidden = Math.max(0, elements.newsroomGrid.childElementCount - visible);
  const collapsed = elements.newsroomGrid.dataset.collapsed === "true";
  elements.newsroomsMore.hidden = hidden === 0;
  elements.newsroomsMore.setAttribute("aria-expanded", String(!collapsed));
  elements.newsroomsMore.textContent = collapsed ? text.newsroomsMore(hidden) : text.newsroomsLess;
}

function toggleNewsroomsMore() {
  const collapsed = elements.newsroomGrid.dataset.collapsed === "true";
  elements.newsroomGrid.dataset.collapsed = String(!collapsed);
  updateNewsroomsMore();
}

async function showOnlySource(slug) {
  state.selectedSources = new Set([slug]);
  for (const chip of elements.sourcesList.querySelectorAll(".chip")) {
    chip.setAttribute("aria-pressed", String(chip.dataset.slug === slug));
  }
  updateSourcesCount();
  saveFilters();
  await reloadFeed();
  focusStream();
}

/* ---------- Keeping the page current: clocks and fresh stories ---------- */

function refreshClocks() {
  for (const time of document.querySelectorAll("time.meta__time")) {
    time.textContent = formatTime(new Date(time.dateTime));
  }
}

/** Polls the first page and offers new stories instead of moving content under the reader. */
async function checkForFreshStories() {
  if (document.hidden || !state.newestPublishedAt) return;
  try {
    const { page, savedAt } = await fetchArticles(buildArticlesUrl(null));
    // Still no network: a stored answer has nothing new to offer
    if (savedAt) return retryWhileSaved();
    const newest = new Date(state.newestPublishedAt);
    const freshCount = page.items.filter((article) => new Date(article.publishedAt) > newest).length;
    if (freshCount === 0) {
      // The network is back and the saved news are still the latest ones
      state.savedAt = null;
      renderSavedNote();
      return;
    }

    elements.fresh.querySelector(".fresh__count").textContent = text.freshStories(freshCount);
    if (elements.fresh.hidden) announce(text.freshStories(freshCount));
    elements.fresh.hidden = false;
  } catch {
    // Offline for a moment: the next check will try again
  }
}

/** After a failed load the page tries again by itself; otherwise it only looks for something new. */
function onConnectionBack() {
  if (elements.status.classList.contains("notice--error")) loadPage();
  else checkForFreshStories();
}

function showFreshStories() {
  elements.fresh.hidden = true;
  scrollToTop();
  refreshPage();
}

/**
 * New stories in place, or the whole page when a new version of Laurin is waiting (see pwa.js): the content
 * is about to change anyway, so the reader does not notice the reload.
 */
function refreshPage() {
  if (!isUpdateReady()) return reloadFeed();
  location.reload();
  // Never settles, so the pull-to-refresh disc keeps turning until the new page replaces this one
  return new Promise(() => {});
}

/* ---------- Installed app: tabs, refresh, endless stream (see app-shell.js) ---------- */

/** Pages of the stream that load by themselves; after these the button returns, so the footer stays reachable. */
const AUTO_PAGES = 3;
/** How far below the screen the end of the stream may be when the next page starts loading. */
const AUTO_LOAD_MARGIN = "900px";
let autoPagesLeft = AUTO_PAGES;

/** The home tab from the home page: back to the top; from a filtered or place page the link does the work. */
function openNewsTab() {
  if (state.query || state.topic || state.place) return false;
  if (!elements.search.hidden) closeSearch();
  scrollToTop();
  return true;
}

/**
 * In a browser tab the search field sits in the masthead, at the top of the page: go there first, so the
 * keyboard does not cover a jump. The installed app opens it as a sheet over the screen (styles.css), so the
 * reader stays where they were.
 */
function openSearchTab() {
  if (!isTouchApp) window.scrollTo(0, 0);
  openSearch();
  return true;
}

/** With a town chosen the tab opens the town's own page; without one, the picker on the home page. */
function openPlaceTab() {
  if (readSavedPlace() || elements.place.hidden) return false;
  if (!elements.search.hidden) closeSearch();
  elements.place.scrollIntoView({ block: "start" });
  return true;
}

const TAB_OPENERS = { news: openNewsTab, search: openSearchTab, place: openPlaceTab };

function connectAppShell() {
  connectPage({
    openTab: (id) => TAB_OPENERS[id]?.() ?? false,
    refresh: refreshPage,
  });
  if (isTouchApp) autoLoadStream();
}

/** An app's list goes on by itself: the next page loads before the reader reaches the end. */
function autoLoadStream() {
  const observer = new IntersectionObserver(async (entries) => {
    if (!entries.at(-1).isIntersecting || elements.loadMore.disabled || autoPagesLeft === 0) return;
    autoPagesLeft -= 1;
    await loadPage();
    // An observer only reports changes: watching again asks for the position after the new stories
    observer.unobserve(elements.loadMore);
    observer.observe(elements.loadMore);
  }, { rootMargin: AUTO_LOAD_MARGIN });
  observer.observe(elements.loadMore);
}

/**
 * Addresses that open the home page on one of its parts: ?cerca=1 (the search, also the icon's shortcut)
 * and ?paese=1 (the town picker). They are read before the address is rewritten with the filters.
 */
async function openLaunchTarget(params, firstPage) {
  if (params.has("cerca") && !state.query) openSearch();
  if (!params.has("paese")) return;
  await firstPage;
  await placeSectionReady;
  openPlaceTab();
}

/* ---------- Formatting ---------- */

/** Built once: creating a formatter costs far more than using it, and every card needs two or three. */
const FORMATS = {
  fullDate: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }),
  dateTime: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }),
  weekday: new Intl.DateTimeFormat(locale, { weekday: "long" }),
  clock: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
  shortDate: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
};

function formatDay(date) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return text.today;
  if (date.toDateString() === yesterday.toDateString()) return text.yesterday;
  return FORMATS.weekday.format(date);
}

/** "14:32" today, "25 dic, 14:32" on any other day. */
function formatClock(date) {
  const clock = FORMATS.clock.format(date);
  return date.toDateString() === new Date().toDateString() ? clock : `${FORMATS.shortDate.format(date)}, ${clock}`;
}

function formatTime(date, withPrefix = false) {
  const minutesAgo = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutesAgo < 1) return text.justNow;
  if (minutesAgo < 60) return text.minutesAgo(minutesAgo);
  const label = formatClock(date);
  if (!withPrefix) return label;
  return uiLanguage === "de" ? `um ${label}` : `alle ${label}`;
}

/* ---------- Icons ---------- */

/** Lucide line icons (ISC licence), drawn inline in the colour of the text around them. */



/* ---------- Theme ---------- */

const THEME_COLORS = { light: "#F3F0E8", dark: "#0F0F0E" };
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function currentTheme() {
  return document.documentElement.dataset.theme ?? (systemDark.matches ? "dark" : "light");
}

function syncThemeControls() {
  const theme = currentTheme();
  elements.themeToggle.setAttribute("aria-label", theme === "dark" ? text.themeToLight : text.themeToDark);
  syncStatusBarColor();
}

/**
 * The phone's status bar (and Android's address bar) takes theme-color. It follows the masthead, so the top of
 * the screen is one piece with the page: the live sky while the page sits at its top, which changes with the
 * hour, and paper once it scrolls. A see-through masthead (the scrolled, blurred one) falls back to the theme's
 * paper, since a status bar cannot be translucent.
 */
let statusBarColor = "";

function syncStatusBarColor() {
  const masthead = document.querySelector(".masthead");
  const background = masthead ? getComputedStyle(masthead).backgroundColor : "";
  const opaque = /^rgb\(/.test(background) || /^color\(srgb [^/]+\)$/.test(background);
  const color = opaque ? background : THEME_COLORS[currentTheme()];
  if (color === statusBarColor) return;
  statusBarColor = color;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = color;
}

/** The colour of the sky above the mountains right now, whatever the light or dark theme. */
function skyColor() {
  return getComputedStyle(document.documentElement).getPropertyValue("--sky-zenith").trim();
}

/** index.html may have put the strip there already, in the sky of the last visit in this session. */
let tintedSky = document.querySelector(".status-tint")?.style.backgroundColor ?? "";

/** The installed iPhone app keeps the sky's colour in its status bar, at the top of the page and below it. */
function syncIosStatusBar() {
  if (!isRunningAsApp() || !isAppleMobile()) return;
  const sky = skyColor();
  if (!sky || sky === tintedSky) return;
  tintedSky = sky;
  tintIosStatusBar(sky);
}

/**
 * iOS 26 ignores theme-color in a home-screen app: it paints the status bar with the opaque fixed element at
 * the top edge of the page, else with the body's paper, and samples again whenever a fixed element is added
 * or removed (a strip shown for a moment only flashes: its removal brings the paper back).
 * So a strip in the sky's colour stays at the top for good: over the sky masthead it cannot be seen, and once
 * the page scrolls it is the sky's edge under the status bar, which follows the sky, never the theme.
 * A new colour is a new strip, added before the old one leaves, because iOS does not see a colour change on
 * an element already there. A fixed height (12px, styles.css), not the safe-area inset: with the default status
 * bar that inset is 0, and WebKit ignores an element with no height.
 */
function tintIosStatusBar(color) {
  const old = document.querySelector(".status-tint");
  if (color) {
    const strip = document.createElement("div");
    strip.className = "status-tint";
    strip.setAttribute("aria-hidden", "true");
    strip.style.background = color;
    document.body.append(strip);
  }
  old?.remove();
}

/** Re-reads the colour whenever something that sets the masthead's background changes. */
function watchStatusBarColor() {
  const masthead = document.querySelector(".masthead");
  if (!masthead) return;
  const changes = new MutationObserver(syncStatusBarColor);
  changes.observe(masthead, { attributes: true, attributeFilter: ["class"] });
  changes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-sky", "data-theme"] });
  // The masthead fades between sky and paper: read the colour again once the fade has landed
  masthead.addEventListener("transitionend", syncStatusBarColor);
  systemDark.addEventListener("change", syncStatusBarColor);
  syncStatusBarColor();
  watchSky();
}

/** panorama.js writes the sky's colours on <html>; they fade in over SKY_FADE_MS, so read now and once landed. */
const SKY_FADE_MS = 1300;

function watchSky() {
  let landed;
  const onSky = () => {
    syncIosStatusBar();
    clearTimeout(landed);
    landed = setTimeout(syncIosStatusBar, SKY_FADE_MS);
  };
  new MutationObserver(onSky).observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-sky"] });
  onSky();
}

function toggleTheme() {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Storage unavailable: the choice lasts until the page is closed
  }
  syncThemeControls();
}

/* ---------- Analytics (cookieless) ---------- */

/**
 * GoatCounter counts visits without cookies or personal data, and only when this deployment configures it.
 * Its script is served by Laurin itself (public/vendor), so the browser only talks to the counting endpoint.
 * Clicks towards a newsroom are counted per outlet: the number that shows what the site gives back to them.
 */
async function loadAnalytics() {
  // A visitor who asked not to be tracked is not counted at all
  if (navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true) return;
  let analytics = null;
  try {
    ({ analytics } = await fetchJson("/api/site-config"));
  } catch {
    return;
  }
  if (!analytics?.endpoint) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = "/vendor/goatcounter-count.js";
  script.dataset.goatcounter = analytics.endpoint;
  document.head.append(script);

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[data-outlet]");
    if (!link || !window.goatcounter?.count) return;
    const topic = link.dataset.topic ?? "none";
    window.goatcounter.count({ path: `outbound/${link.dataset.outlet}/${topic}`, title: `${link.dataset.outlet} · ${topic}`, event: true });
  });
}

/* ---------- Panorama ---------- */

/** The Catinaccio strip under the masthead; as soon as the page scrolls the masthead goes back to paper; once the big name slides under it, its own name returns. */
function initPanorama() {
  const root = document.getElementById("panorama");
  if (!root) return;
  mountPanorama(root, { language: uiLanguage });
  // Hidden: type "laurin" or tap the sky three times (see rosengarten.js)
  mountRosengarten(root, { language: uiLanguage });
  const masthead = document.querySelector(".masthead");
  if (!masthead || !("IntersectionObserver" in window)) return;
  const under = { rootMargin: `-${Math.round(masthead.getBoundingClientRect().height)}px 0px 0px 0px` };
  // The masthead is part of the sky only with the page at its top
  // In the installed phone app the masthead stays sky for good, like the status bar above it: switching to
  // paper 4px into a scroll, while the bar was still in view, flipped the language pills' colours mid-gesture
  const onScroll = () => masthead.classList.toggle("is-scrolled", !isTouchApp && window.scrollY > 4);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  // The big name in the sky stands in for the masthead's own until it slides under the bar
  new IntersectionObserver(([entry]) => masthead.classList.toggle("is-past-title", !entry.isIntersecting), under).observe(
    root.querySelector(".panorama__name"),
  );
}

/* ---------- Init ---------- */

/** Native share sheet where there is one (phones); elsewhere the address goes to the clipboard. */
async function shareSite() {
  const url = `${location.origin}/`;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Laurin", text: text.shareText, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    labelWithIcon(elements.pledgeShare, text.linkCopied, "check");
    announce(text.linkCopied);
    setTimeout(() => (elements.pledgeShare.textContent = text.shareSite), 2400);
  } catch {
    // Share dismissed or clipboard refused: nothing to undo
  }
}

function init() {
  const launchParams = new URLSearchParams(location.search);
  applyTranslations();
  readSavedFilters();
  // A shared link wins over this browser's saved filters; otherwise the URL is aligned to them
  if (readFiltersFromUrl()) saveFiltersToStorageOnly();
  else history.replaceState(null, "", filtersUrl());
  shownSearch = location.search;

  for (const button of elements.languageButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === state.language));
    button.addEventListener("click", () => selectLanguage(button.dataset.lang));
  }
  elements.sourcesReset.addEventListener("click", resetSources);
  elements.sourcesMore.addEventListener("click", toggleSourcesMore);
  elements.newsroomsMore.addEventListener("click", toggleNewsroomsMore);
  // Phone ⇄ desktop (a rotated tablet) changes how many cards are folded: the "+N" follows
  NARROW_NEWSROOMS.addEventListener("change", updateNewsroomsMore);
  elements.streamTopicClear.addEventListener("click", clearTopic);
  elements.streamSearchClear.addEventListener("click", clearSearch);
  elements.searchToggle.addEventListener("click", () => (elements.search.hidden ? openSearch() : closeSearch()));
  elements.searchClose.addEventListener("click", closeSearch);
  elements.search.addEventListener("submit", (event) => {
    event.preventDefault();
    runSearch(elements.searchInput.value);
  });
  elements.search.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSearch();
  });
  if (state.query) {
    elements.search.hidden = false;
    elements.searchToggle.setAttribute("aria-expanded", "true");
    elements.searchInput.value = state.query;
  }
  labelWithIcon(elements.worldMore, text.moreOnTopic, "arrow-right");
  elements.worldMore.setAttribute("aria-label", `${text.moreOnTopic}: ${topicName("mondo")}`);
  elements.worldMore.addEventListener("click", () => selectTopic("mondo"));
  elements.pledgeLanguage.textContent = text.pledge2Action;
  elements.pledgeLanguage.addEventListener("click", async () => {
    await selectLanguage("lld");
    focusStream();
  });
  elements.pledgeShare.addEventListener("click", shareSite);
  window.addEventListener("popstate", applyFiltersFromHistory);
  elements.loadMore.addEventListener("click", loadPage);
  elements.fresh.addEventListener("click", showFreshStories);
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.marqueeToggle.addEventListener("click", toggleMarquee);
  systemDark.addEventListener("change", syncThemeControls);
  syncThemeControls();
  updateSourcesCount();

  setInterval(refreshClocks, CLOCK_TICK_MS);
  setInterval(checkForFreshStories, FRESH_CHECK_MS);
  window.addEventListener("online", onConnectionBack);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    refreshClocks();
    checkForFreshStories();
  });

  loadSources().catch(() => (elements.sourcesCount.textContent = ""));
  initPanorama();
  mountToday(document.getElementById("today"), { language: uiLanguage });
  setUpInstallInvitation();
  watchStatusBarColor();
  lockZoomInInstalledApp();
  mountTranslator({
    button: document.getElementById("translate-toggle"),
    status: document.getElementById("translate-status"),
    // The whole page: the headline ribbon sits above <main>
    root: document.body,
    uiLanguage,
  });
  loadAnalytics();
  connectAppShell();
  const firstPage = loadPage();
  openLaunchTarget(launchParams, firstPage);
  endLaunch(firstPage);
  syncTabs();
}

init();
