/* ============================================================
   Le redazioni: the complete list of newsrooms on a page of its own.
   It shows the same cards as the block on the home page (built by newsrooms.js),
   but never folds them: every outlet is listed, with no "show all" button.
   ============================================================ */

import { NEWSROOM_TEXT, createNewsroom, fillNewsroomCount } from "./newsrooms.js";

/** Page copy. Italian is also written in the HTML, so only German has to replace it at load time. */
const translations = {
  it: {
    ...NEWSROOM_TEXT.it,
    skip: "Vai al contenuto",
    back: "Torna alle notizie",
    loadError: "Non è stato possibile caricare l'elenco delle redazioni. Riprova tra poco.",
    newTabHint: "si apre sul sito della testata, in una nuova scheda",
    footerStatement: "Informati. Fatti un'idea. Partecipa.",
    legalNav: "Informazioni legali",
    privacyLink: "Privacy policy",
    cookieLink: "Cookie policy",
    legalLink: "Note legali",
  },
  de: {
    ...NEWSROOM_TEXT.de,
    skip: "Zum Inhalt",
    back: "Zurück zu den Nachrichten",
    loadError: "Die Liste der Redaktionen konnte nicht geladen werden. Versuch es gleich noch einmal.",
    newTabHint: "öffnet die Seite des Mediums in einem neuen Tab",
    footerStatement: "Informier dich. Bild dir eine Meinung. Mach mit.",
    legalNav: "Rechtliche Hinweise",
    privacyLink: "Datenschutz",
    cookieLink: "Cookie-Richtlinie",
    legalLink: "Impressum und Hinweise",
  },
};

const uiLanguage = navigator.language?.toLowerCase().startsWith("de") ? "de" : "it";
const text = translations[uiLanguage];

const elements = {
  main: document.getElementById("main"),
  count: document.getElementById("newsrooms-count"),
  grid: document.getElementById("newsroom-grid"),
  error: document.getElementById("newsrooms-error"),
};

function applyTranslations() {
  document.documentElement.lang = uiLanguage;
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const value = text[element.dataset.i18n];
    if (typeof value === "string") element.textContent = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-aria]")) {
    element.setAttribute("aria-label", text[element.dataset.i18nAria]);
  }
}

/**
 * "Solo le sue notizie" on this page: there is no feed here to filter, so the reader
 * is sent to the home page with that single outlet already selected.
 */
function showOnlySource(slug) {
  // ?fonti= is the home page's own shareable filter (readFiltersFromUrl in app.js): the whole front page,
  // not just the stream, comes up with this one outlet. The home saves filters it reads from the address,
  // so the choice stays like a click on that outlet's chip would, and "Mostra tutte" there undoes it.
  // No #anchor: the front already shows its stories above the fold.
  location.assign(`/?${new URLSearchParams({ fonti: slug })}`);
}

/** Same order as on the home page: the busiest newsrooms first, then alphabetical. */
function sortByActivity(sources) {
  return [...sources].sort((a, b) => (b.articlesToday ?? 0) - (a.articlesToday ?? 0) || a.name.localeCompare(b.name));
}

async function init() {
  applyTranslations();
  try {
    const response = await fetch("/api/sources", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const sources = await response.json();
    // Only outlets Laurin actually reads, exactly like the home page block
    const sorted = sortByActivity(sources.filter((source) => source.activeFeeds > 0));
    fillNewsroomCount(elements.count, text, sorted);
    elements.grid.replaceChildren(
      ...sorted.map((source) => createNewsroom(source, { text, uiLanguage, onOnlySource: showOnlySource, headingLevel: 2 })),
    );
  } catch (error) {
    console.error("Newsrooms could not be loaded", error);
    elements.error.hidden = false;
  } finally {
    elements.main.setAttribute("aria-busy", "false");
  }
}

init();
