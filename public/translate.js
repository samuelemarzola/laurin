/* ============================================================
   Headlines in the reader's language, translated on the device
   Alto Adige reads in three languages and most people read one of them well. A German headline on an
   Italian page (or the other way round) is a story the reader skips. Browsers with a built-in
   translator (Chrome's Translator API) can turn those headlines into the reader's language without
   sending a word anywhere: the model runs on the computer. Where that API is missing, nothing shows.

   What the reader gets: one toggle in the intro line that names the direction ("Traduci dal tedesco
   all'italiano"). On: every headline in a language the browser can translate is shown translated, with
   the original kept as its tooltip and restored when the toggle goes off.
   Ladin is asked for too. No browser translates it yet (Chrome answers "unavailable"), so today its
   headlines stay as they are and the toggle's hint says so; the day a browser adds it, the label becomes
   "dal tedesco e dal ladino" without a change here.
   ============================================================ */

const TRANSLATE_KEY = "laurin-translate";

/** Languages headlines may be translated from, besides the interface language. Order = order in the label. */
const SOURCE_LANGUAGES = { it: ["de", "lld"], de: ["it", "lld"] };

export const TRANSLATE_TEXT = {
  it: {
    from: { de: "dal tedesco", it: "dall'italiano", lld: "dal ladino" },
    translateToggle: (froms) => `Traduci ${froms.join(" e ")} all'italiano`,
    translateHint: "Il browser traduce i titoli sul tuo dispositivo: nessun testo esce dal computer. Il titolo originale resta sotto il puntatore.",
    ladinUntranslated: "I titoli in ladino restano in originale: il browser non sa ancora tradurli.",
    translateLoading: (percent) => `Preparo il traduttore… ${percent}%`,
    translateOn: (froms) => `Titoli tradotti ${froms.join(" e ")} all'italiano`,
    translateOff: "Titoli di nuovo in originale",
    translateFailed: "Il traduttore del browser non è disponibile adesso.",
  },
  de: {
    from: { it: "dem Italienischen", de: "dem Deutschen", lld: "dem Ladinischen" },
    translateToggle: (froms) => `Aus ${froms.join(" und ")} ins Deutsche übersetzen`,
    translateHint: "Der Browser übersetzt die Titel auf deinem Gerät: Kein Text verlässt den Computer. Der Originaltitel bleibt unter dem Mauszeiger.",
    ladinUntranslated: "Ladinische Titel bleiben im Original: Der Browser kann sie noch nicht übersetzen.",
    translateLoading: (percent) => `Übersetzer wird vorbereitet… ${percent} %`,
    translateOn: (froms) => `Titel aus ${froms.join(" und ")} ins Deutsche übersetzt`,
    translateOff: "Titel wieder im Original",
    translateFailed: "Der Übersetzer des Browsers ist gerade nicht verfügbar.",
  },
};

/** Headline links in the other language: card, lead and topic titles carry `lang` on the heading, the ribbon on the link. */
function headlineSelector(language) {
  return `:is(h2, h3, h4)[lang="${language}"] a, a.marquee__link[lang="${language}"]`;
}

/**
 * Short words that only one of the two languages uses. Feeds sometimes label a story with the outlet's
 * language rather than the story's ("Nuove nevicate e vento forte" marked German), and a translator fed
 * Italian as German garbles it. Counting these words is enough to tell a headline's language apart.
 */
const MARKERS = {
  it: new Set(["il", "lo", "la", "gli", "le", "di", "del", "della", "dei", "delle", "e", "è", "che", "per", "con", "nel", "nella", "alla", "al", "un", "una", "non", "si", "sono", "dopo", "tra", "più"]),
  de: new Set(["der", "die", "das", "und", "mit", "für", "von", "vom", "im", "ist", "nicht", "ein", "eine", "einen", "den", "dem", "des", "auf", "zu", "zum", "zur", "bei", "nach", "aus", "wird", "sich", "über", "nur", "auch"]),
};

function markerCount(headline, language) {
  return headline.toLowerCase().split(/[^\p{L}]+/u).filter((word) => MARKERS[language].has(word)).length;
}

/**
 * True unless the headline reads as the target language already (then the label was wrong). Ladin has
 * no marker list: its feeds are Ladin-only, so the label is trusted.
 */
export function needsTranslation(headline, source, target) {
  if (!MARKERS[source]) return true;
  const sourceScore = markerCount(headline, source) + (source === "de" && /[äöüß]/i.test(headline) ? 1 : 0);
  return markerCount(headline, target) <= sourceScore;
}

function readSaved() {
  try {
    return localStorage.getItem(TRANSLATE_KEY) === "on";
  } catch {
    return false;
  }
}

function save(isOn) {
  try {
    if (isOn) localStorage.setItem(TRANSLATE_KEY, "on");
    else localStorage.removeItem(TRANSLATE_KEY);
  } catch {
    // Storage unavailable: the toggle lasts until the page is closed
  }
}

/**
 * Wires the toggle. Shows it only when the browser can translate the other language into the
 * interface language; turns itself on at load when the reader left it on and the model is already
 * on the device (a first download needs a click, which browsers require anyway).
 */
export async function mountTranslator({ button, status, root, uiLanguage }) {
  if (!("Translator" in self) || !button) return;
  const target = uiLanguage === "de" ? "de" : "it";
  const text = TRANSLATE_TEXT[target];

  // Ask the browser about each language; keep those it can translate (now or after a download)
  const availability = new Map();
  for (const source of SOURCE_LANGUAGES[target]) {
    try {
      availability.set(source, await self.Translator.availability({ sourceLanguage: source, targetLanguage: target }));
    } catch {
      availability.set(source, "unavailable");
    }
  }
  const sources = SOURCE_LANGUAGES[target].filter((source) => availability.get(source) !== "unavailable");
  if (sources.length === 0) return;
  const froms = sources.map((source) => text.from[source]);
  const toggleLabel = text.translateToggle(froms);

  const label = button.querySelector("[data-translate-label]") ?? button;
  label.textContent = toggleLabel;
  button.title = sources.includes("lld") ? text.translateHint : `${text.translateHint} ${text.ladinUntranslated}`;
  button.setAttribute("aria-pressed", "false");
  button.hidden = false;

  /** original headline → its translation, so the ribbon's copies and reloaded pages cost one call each */
  const cache = new Map();
  /** One translator per source language, created on first use */
  const translators = new Map();
  let isOn = false;

  const announce = (message) => {
    if (status) status.textContent = message;
  };

  async function createTranslators() {
    for (const source of sources) {
      if (translators.has(source)) continue;
      translators.set(source, await self.Translator.create({
        sourceLanguage: source,
        targetLanguage: target,
        monitor(monitor) {
          monitor.addEventListener("downloadprogress", (event) => {
            label.textContent = text.translateLoading(Math.round(event.loaded * 100));
          });
        },
      }));
    }
  }

  /** Translates the headlines under `scope`, language by language, skipping those already done. */
  async function translateWithin(scope) {
    for (const source of sources) await translateLanguageWithin(scope, source);
  }

  /** One at a time: the model queues anyway. */
  async function translateLanguageWithin(scope, source) {
    const translator = translators.get(source);
    if (!translator) return;
    const links = [...(scope.matches?.(headlineSelector(source)) ? [scope] : []), ...scope.querySelectorAll(headlineSelector(source))];
    for (const link of links) {
      if (!isOn) return;
      if (link.dataset.original) continue;
      const original = link.textContent.trim();
      if (!original || !needsTranslation(original, source, target)) continue;
      try {
        if (!cache.has(original)) cache.set(original, await translator.translate(original));
      } catch {
        continue;
      }
      if (!isOn || link.dataset.original) continue;
      link.dataset.original = original;
      link.dataset.originalLang = source;
      link.dataset.originalTitle = link.getAttribute("title") ?? "";
      link.textContent = cache.get(original);
      link.lang = target;
      link.title = original;
      link.classList.add("is-translated");
    }
  }

  function restoreAll() {
    for (const link of root.querySelectorAll("a[data-original]")) {
      link.textContent = link.dataset.original;
      link.lang = link.dataset.originalLang;
      if (link.dataset.originalTitle) link.title = link.dataset.originalTitle;
      else link.removeAttribute("title");
      link.classList.remove("is-translated");
      delete link.dataset.original;
      delete link.dataset.originalLang;
      delete link.dataset.originalTitle;
    }
  }

  // Stories keep arriving (next pages, the town section, new stories on refresh): translate them as they land
  const observer = new MutationObserver((mutations) => {
    if (!isOn) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) translateWithin(node);
      }
    }
  });

  async function turnOn() {
    button.setAttribute("aria-busy", "true");
    try {
      await createTranslators();
    } catch {
      label.textContent = toggleLabel;
      button.removeAttribute("aria-busy");
      announce(text.translateFailed);
      return;
    }
    label.textContent = toggleLabel;
    button.removeAttribute("aria-busy");
    isOn = true;
    save(true);
    button.setAttribute("aria-pressed", "true");
    observer.observe(root, { childList: true, subtree: true });
    announce(text.translateOn(froms));
    await translateWithin(root);
  }

  function turnOff() {
    isOn = false;
    save(false);
    observer.disconnect();
    restoreAll();
    button.setAttribute("aria-pressed", "false");
    announce(text.translateOff);
  }

  button.addEventListener("click", () => (isOn ? turnOff() : turnOn()));
  // Without a click only models already on the device may load: browsers require a gesture to download one
  if (readSaved() && sources.every((source) => availability.get(source) === "available")) turnOn();
}
