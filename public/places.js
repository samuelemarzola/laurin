/* ============================================================
   Il tuo paese / Dein Ort
   Stories by municipality and district. The server finds the places a story names (src/places) and
   counts them (/api/places); this module turns that into three things on the page:
   - the "Il tuo paese" section on the home page: pick a zone or a municipality once, the choice is
     remembered in this browser and its latest stories stay at hand;
   - the place pages (/luogo/merano): the whole home page filtered to one place;
   - the small place link on every story, which leads to that place's page.
   ============================================================ */

import { icon, labelWithIcon } from "./newsrooms.js";
import { PLACE_KEY } from "./storage-keys.js";

/** Stories shown in the section: two rows of three, enough to see what is going on without a scroll. */
const PLACE_STORIES = 6;

export const PLACE_TEXT = {
  it: {
    placeTitle: "Il tuo paese",
    placeNote: "Scegli dove vivi: Laurin tiene da parte le notizie di lì, da tutte le redazioni. La scelta resta solo in questo browser.",
    placeToday: (count) => (count === 0 ? "nessuna oggi" : count === 1 ? "1 notizia oggi" : `${count} notizie oggi`),
    placeWeek: (count) => (count === 1 ? "1 in settimana" : `${count} in settimana`),
    placeSearchLabel: "Oppure scrivi il tuo comune",
    placeSearchHint: "Es. Lana, Kaltern, Urtijëi",
    placeSearchSubmit: "Scegli",
    placeNotFound: (value) => `«${value}» non è un comune dell'Alto Adige. Prova col nome italiano o tedesco.`,
    placeAll: (from) => `Tutte le notizie ${from}`,
    placeChange: "Cambia paese",
    placeRss: "Segui con RSS",
    placeNearby: "Qui intorno oggi",
    placeEmpty: (from) => `Nessuna notizia ${from} negli ultimi giorni. Quando una redazione ne scrive, la trovi qui.`,
    placeTag: (from) => `Altre notizie ${from}`,
    placeIntro: (from) => `Le notizie ${from}, da tutte le redazioni dell'Alto Adige. Ogni titolo ti porta alla fonte: leggila lì.`,
    placeBack: "Torna a tutto l'Alto Adige",
    placeStream: (from) => `Tutto ${from}, minuto per minuto`,
    placeZones: "Zone dell'Alto Adige",
  },
  de: {
    placeTitle: "Dein Ort",
    placeNote: "Wähle, wo du lebst: Laurin legt dir die Nachrichten von dort zurecht, aus allen Redaktionen. Die Wahl bleibt nur in diesem Browser.",
    placeToday: (count) => (count === 0 ? "heute keine" : count === 1 ? "1 Nachricht heute" : `${count} Nachrichten heute`),
    placeWeek: (count) => (count === 1 ? "1 diese Woche" : `${count} diese Woche`),
    placeSearchLabel: "Oder schreib deine Gemeinde",
    placeSearchHint: "Z. B. Lana, Kaltern, Urtijëi",
    placeSearchSubmit: "Wählen",
    placeNotFound: (value) => `„${value}" ist keine Südtiroler Gemeinde. Versuch es mit dem deutschen oder italienischen Namen.`,
    placeAll: (from) => `Alle Nachrichten ${from}`,
    placeChange: "Ort ändern",
    placeRss: "Per RSS folgen",
    placeNearby: "Heute in der Nähe",
    placeEmpty: (from) => `Keine Nachrichten ${from} in den letzten Tagen. Sobald eine Redaktion darüber schreibt, steht es hier.`,
    placeTag: (from) => `Weitere Nachrichten ${from}`,
    placeIntro: (from) => `Die Nachrichten ${from}, aus allen Redaktionen Südtirols. Jeder Titel führt zur Quelle: Lies dort weiter.`,
    placeBack: "Zurück zu ganz Südtirol",
    placeStream: (from) => `Alles ${from}, Minute für Minute`,
    placeZones: "Gebiete Südtirols",
  },
};

/* ---------- Data ---------- */

/** slug → { slug, name, isDistrict, district, today, week }, filled by loadPlaces(). */
const index = new Map();
let loading;

/** Fetches /api/places once per page; later calls share the same request. */
export function loadPlaces() {
  loading ??= fetch("/api/places", { headers: { Accept: "application/json" } })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(({ districts }) => {
      for (const district of districts) {
        index.set(district.slug, { ...district, isDistrict: true, district: district.slug });
        for (const municipality of district.municipalities) {
          index.set(municipality.slug, { ...municipality, isDistrict: false, district: district.slug });
        }
      }
      return districts;
    });
  return loading;
}

/** The place's name in the interface language (Ladin valleys keep their Italian or German name). */
export function placeName(slug, uiLanguage) {
  const entry = index.get(slug);
  if (!entry) return "";
  return uiLanguage === "de" ? entry.name.de : entry.name.it;
}

/**
 * "From a place" as each language says it. Zones need their article ("dalla Val Pusteria", "aus dem
 * Pustertal"); municipalities take the bare preposition, except those named after their valley.
 */
const ZONE_FROM = {
  it: {
    bolzano: "da Bolzano",
    burgraviato: "dal Burgraviato",
    "val-venosta": "dalla Val Venosta",
    "valle-isarco": "dalla Valle Isarco",
    "alta-valle-isarco": "dall'Alta Valle Isarco",
    "val-pusteria": "dalla Val Pusteria",
    "salto-sciliar": "da Salto-Sciliar",
    "oltradige-bassa-atesina": "dall'Oltradige e dalla Bassa Atesina",
  },
  de: {
    bolzano: "aus Bozen",
    burgraviato: "aus dem Burggrafenamt",
    "val-venosta": "aus dem Vinschgau",
    "valle-isarco": "aus dem Eisacktal",
    "alta-valle-isarco": "aus dem Wipptal",
    "val-pusteria": "aus dem Pustertal",
    "salto-sciliar": "aus Salten-Schlern",
    "oltradige-bassa-atesina": "aus dem Überetsch-Unterland",
  },
};

export function fromPlace(slug, uiLanguage) {
  const language = uiLanguage === "de" ? "de" : "it";
  const zone = index.get(slug)?.isDistrict ? ZONE_FROM[language][slug] : undefined;
  if (zone) return zone;
  const name = placeName(slug, uiLanguage);
  if (language === "de") return /tal$/i.test(name) ? `aus dem ${name}` : `aus ${name}`;
  if (/^(Val|Valle) /.test(name)) return `dalla ${name}`;
  return `da ${name}`;
}

/** The place a /luogo/<slug> address is about, or "" on any other page. */
export function placeFromPath(pathname = location.pathname) {
  const match = pathname.match(/^\/luogo\/([a-z0-9-]+)\/?$/);
  return match ? match[1] : "";
}

export function readSavedPlace() {
  try {
    return localStorage.getItem(PLACE_KEY) ?? "";
  } catch {
    return "";
  }
}

function savePlace(slug) {
  try {
    if (slug) localStorage.setItem(PLACE_KEY, slug);
    else localStorage.removeItem(PLACE_KEY);
  } catch {
    // Storage unavailable: the choice lasts until the page is closed
  }
}

/**
 * The one place a story card names. A municipality beats a district (it says more), and among several
 * municipalities the first in alphabetical order wins: Val Gardena stories name all three villages,
 * and "Ortisei" is the one readers know.
 */
export function primaryPlace(places = []) {
  const known = places.filter((slug) => index.has(slug));
  return known.find((slug) => !index.get(slug).isDistrict) ?? known[0] ?? "";
}

/** "📍 Merano" under a headline, leading to the place page; null when the story names no place. */
export function placeLink(article, text, uiLanguage) {
  const slug = primaryPlace(article.places);
  if (!slug) return null;
  const name = placeName(slug, uiLanguage);
  const link = document.createElement("a");
  link.className = "place-tag";
  link.href = `/luogo/${slug}`;
  link.setAttribute("aria-label", text.placeTag(fromPlace(slug, uiLanguage)));
  link.translate = false;
  link.append(icon("map-pin"), name);
  return link;
}

/* ---------- Matching what the reader types ---------- */

/** Lowercase, umlauts spelled out, accents and punctuation dropped: "Völs" and "voels" meet. */
function normalize(value) {
  return value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The option label in the list: "Merano / Meran", or one name when both are the same. */
function optionLabel(entry) {
  const names = [...new Set([entry.name.it, entry.name.de, entry.name.lld].filter(Boolean))];
  return names.join(" / ");
}

/** Finds the municipality or district a typed name means: an option label, or any of its names. */
export function findTypedPlace(value) {
  const wanted = normalize(value);
  if (!wanted) return "";
  for (const entry of index.values()) {
    const candidates = [optionLabel(entry), entry.name.it, entry.name.de, entry.name.lld].filter(Boolean).map(normalize);
    if (candidates.includes(wanted)) return entry.slug;
  }
  return "";
}

/* ---------- The "Il tuo paese" section ---------- */

/**
 * Fills the section. `renderStory` draws one story the way the front page does; `articlesUrl(place)`
 * returns the API address with the reader's language and source filters applied.
 */
export async function mountPlacePicker(section, { text, uiLanguage, renderStory, articlesUrl, isShown = () => false }) {
  const title = section.querySelector("#place-title");
  const note = section.querySelector("#place-note");
  const body = section.querySelector("#place-body");

  let districts;
  try {
    districts = await loadPlaces();
  } catch {
    section.hidden = true;
    return;
  }

  const showPicker = () => {
    title.textContent = text.placeTitle;
    note.textContent = text.placeNote;
    note.hidden = false;
    body.replaceChildren(zoneList(districts, text, uiLanguage, choose), searchForm(districts, text, uiLanguage, choose));
  };

  const showPlace = async (slug) => {
    const entry = index.get(slug);
    title.textContent = placeName(slug, uiLanguage);
    note.hidden = true;

    const list = document.createElement("ul");
    list.className = "place__stories";
    body.replaceChildren(currentPlace(entry, text, uiLanguage, () => choose("")), list);

    try {
      const response = await fetch(articlesUrl(slug), { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { items } = await response.json();
      const picks = pickStories(items.filter((article) => !isShown(article)));
      if (picks.length === 0) {
        const empty = document.createElement("p");
        empty.className = "place__empty";
        empty.textContent = text.placeEmpty(fromPlace(slug, uiLanguage));
        list.replaceWith(empty);
      } else {
        list.replaceChildren(...picks.map(renderStory));
      }
    } catch {
      list.remove();
    }
    const nearby = nearbyPlaces(entry, districts, text, uiLanguage);
    if (nearby) body.append(nearby);
  };

  async function choose(slug) {
    savePlace(slug);
    if (slug) await showPlace(slug);
    else showPicker();
    // The section changed shape under the reader: keep their place in the page and announce the change
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    section.scrollIntoView({ block: "nearest" });
  }

  const saved = readSavedPlace();
  if (saved && index.has(saved)) await showPlace(saved);
  else showPicker();
  section.hidden = false;
}

/** Up to PLACE_STORIES stories, one per outlet first: the same rule as every other block on the page. */
function pickStories(items) {
  const picks = [];
  const outlets = new Set();
  for (const article of items) {
    if (picks.length === PLACE_STORIES) break;
    if (outlets.has(article.source.slug)) continue;
    outlets.add(article.source.slug);
    picks.push(article);
  }
  for (const article of items) {
    if (picks.length === PLACE_STORIES) break;
    if (!picks.includes(article)) picks.push(article);
  }
  return picks;
}

/** The eight zones as large buttons, each with how many stories named it today. */
function zoneList(districts, text, uiLanguage, choose) {
  const list = document.createElement("ul");
  list.className = "place__zones";
  list.setAttribute("aria-label", text.placeZones);
  for (const district of districts) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "place-zone";
    button.dataset.slug = district.slug;
    button.translate = false;

    const name = document.createElement("span");
    name.className = "place-zone__name";
    name.textContent = uiLanguage === "de" ? district.name.de : district.name.it;
    const other = document.createElement("span");
    other.className = "place-zone__other";
    other.textContent = uiLanguage === "de" ? district.name.it : district.name.de;
    const count = document.createElement("span");
    count.className = "place-zone__count";
    count.dataset.empty = String(district.today === 0);
    count.textContent = text.placeToday(district.today);

    button.append(name, other, count);
    button.addEventListener("click", () => choose(district.slug));
    item.append(button);
    list.append(item);
  }
  return list;
}

/** A text field with the 116 municipalities as suggestions, in both languages. */
function searchForm(districts, text, uiLanguage, choose) {
  const form = document.createElement("form");
  form.className = "place__search";
  form.noValidate = true;

  const label = document.createElement("label");
  label.htmlFor = "place-input";
  label.className = "place__search-label";
  label.textContent = text.placeSearchLabel;

  const row = document.createElement("div");
  row.className = "place__search-row";
  const input = document.createElement("input");
  input.id = "place-input";
  input.type = "text";
  input.className = "place__input";
  input.setAttribute("list", "place-options");
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = text.placeSearchHint;
  input.setAttribute("aria-describedby", "place-error");

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "button";
  submit.textContent = text.placeSearchSubmit;

  const options = document.createElement("datalist");
  options.id = "place-options";
  const entries = districts.flatMap((district) => district.municipalities).map((municipality) => index.get(municipality.slug));
  entries.sort((a, b) => placeName(a.slug, uiLanguage).localeCompare(placeName(b.slug, uiLanguage), uiLanguage));
  for (const entry of entries) {
    const option = document.createElement("option");
    option.value = optionLabel(entry);
    options.append(option);
  }

  const error = document.createElement("p");
  error.id = "place-error";
  error.className = "place__error";
  error.setAttribute("role", "status");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) return input.focus();
    const slug = findTypedPlace(value);
    if (slug) {
      error.textContent = "";
      choose(slug);
    } else {
      error.textContent = text.placeNotFound(value);
      input.setAttribute("aria-invalid", "true");
    }
  });
  input.addEventListener("input", () => input.removeAttribute("aria-invalid"));

  row.append(input, submit);
  form.append(label, row, options, error);
  return form;
}

/** The chosen place: its names, today's count, and the ways onward (its page, RSS, another place). */
function currentPlace(entry, text, uiLanguage, reset) {
  const head = document.createElement("div");
  head.className = "place__current";

  const facts = document.createElement("p");
  facts.className = "place__facts";
  const other = document.createElement("span");
  other.className = "place__other-name";
  other.translate = false;
  const otherNames = [...new Set([entry.name.it, entry.name.de, entry.name.lld].filter(Boolean))].filter((name) => name !== placeName(entry.slug, uiLanguage));
  other.textContent = otherNames.join(" / ");
  const counts = document.createElement("span");
  counts.className = "place__counts";
  counts.textContent = `${text.placeToday(entry.today)}, ${text.placeWeek(entry.week)}`;
  facts.append(icon("map-pin"), other, counts);
  if (!other.textContent) other.remove();

  const actions = document.createElement("div");
  actions.className = "place__actions";
  const all = document.createElement("a");
  all.className = "button";
  all.href = `/luogo/${entry.slug}`;
  labelWithIcon(all, text.placeAll(fromPlace(entry.slug, uiLanguage)), "arrow-right");
  const rss = document.createElement("a");
  rss.className = "text-button place__rss";
  rss.href = `/rss.xml?luogo=${entry.slug}`;
  rss.type = "application/rss+xml";
  rss.append(icon("rss"), text.placeRss);
  const change = document.createElement("button");
  change.type = "button";
  change.className = "text-button";
  change.textContent = text.placeChange;
  change.addEventListener("click", reset);
  actions.append(all, rss, change);

  head.append(facts, actions);
  return head;
}

/** Other municipalities of the same zone with stories today, as links to their pages. */
function nearbyPlaces(entry, districts, text, uiLanguage) {
  const district = districts.find((candidate) => candidate.slug === entry.district);
  if (!district) return null;
  const busy = district.municipalities
    .filter((municipality) => municipality.slug !== entry.slug && municipality.today > 0)
    .sort((a, b) => b.today - a.today)
    .slice(0, 8);
  if (busy.length === 0) return null;

  const wrap = document.createElement("p");
  wrap.className = "place__nearby";
  const label = document.createElement("span");
  label.className = "place__nearby-label";
  label.textContent = text.placeNearby;
  wrap.append(label);
  for (const municipality of busy) {
    const link = document.createElement("a");
    link.className = "place-tag";
    link.href = `/luogo/${municipality.slug}`;
    link.translate = false;
    const count = document.createElement("span");
    count.className = "place-tag__count";
    count.textContent = String(municipality.today);
    link.append(placeName(municipality.slug, uiLanguage), count);
    wrap.append(link);
  }
  return wrap;
}
