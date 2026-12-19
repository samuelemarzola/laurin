/**
 * Newsroom cards and the small DOM helpers they need, shared by the home page (app.js)
 * and the full list of newsrooms (redazioni.js).
 *
 * Why a module of its own: app.js boots the whole home page as soon as it is imported,
 * so another page cannot borrow its functions. Everything here is side-effect free.
 */

/** Copy used by the newsroom cards, in both interface languages: one source for every page that shows them. */
export const NEWSROOM_TEXT = {
  it: {
    newsroomsTitle: "Le redazioni che ti raccontano l'Alto Adige",
    newsroomsUnit: (count) => (count === 1 ? "redazione" : "redazioni"),
    newsroomsToday: (stories) => `${stories} notizie nelle ultime 24 ore`,
    newsroomStories: (count) => (count === 1 ? "1 notizia nelle ultime 24 ore" : `${count} notizie nelle ultime 24 ore`),
    newsroomQuiet: "Nessuna notizia nelle ultime 24 ore",
    visitSite: "Vai al sito",
    onlyThisSource: "Solo le sue notizie",
    newsroomsAll: "Vedi l'elenco completo",
    sourceTypes: { newspaper: "Quotidiano", portal: "Portale", agency: "Agenzia", tv: "TV", radio: "Radio", institutional: "Istituzionale", service: "Servizio" },
  },
  de: {
    newsroomsTitle: "Die Redaktionen, die dir Südtirol erzählen",
    newsroomsUnit: (count) => (count === 1 ? "Redaktion" : "Redaktionen"),
    newsroomsToday: (stories) => `${stories} Meldungen in den letzten 24 Stunden`,
    newsroomStories: (count) => (count === 1 ? "1 Meldung in den letzten 24 Stunden" : `${count} Meldungen in den letzten 24 Stunden`),
    newsroomQuiet: "Keine Meldung in den letzten 24 Stunden",
    visitSite: "Zur Seite",
    onlyThisSource: "Nur ihre Meldungen",
    newsroomsAll: "Zur vollständigen Liste",
    sourceTypes: { newspaper: "Zeitung", portal: "Portal", agency: "Agentur", tv: "TV", radio: "Radio", institutional: "Institution", service: "Dienst" },
  },
};

/**
 * The count above the newsroom grid. The number of outlets is the point Laurin wants to make
 * (many newsrooms, one place), so it is set large on its own; today's story count follows in small type.
 */
export function fillNewsroomCount(element, text, sources) {
  const stories = sources.reduce((sum, source) => sum + (source.articlesToday ?? 0), 0);
  const total = document.createElement("strong");
  total.className = "newsrooms__total";
  total.textContent = String(sources.length);
  const unit = document.createElement("span");
  unit.className = "newsrooms__unit";
  unit.textContent = text.newsroomsUnit(sources.length);
  const today = document.createElement("span");
  today.className = "newsrooms__today";
  today.textContent = text.newsroomsToday(stories);
  element.replaceChildren(total, " ", unit, " ", today);
}

/**
 * One line per newsroom: who they are and what they cover. Facts checked against public sources;
 * where a founding year could not be confirmed, the line says what the outlet does instead.
 */
export const NEWSROOM_ABOUT = {
  "ansa-trentino-alto-adige": {
    it: "L'agenzia di stampa nazionale, nata nel 1945: dalla redazione regionale, notizie verificate in tempo reale",
    de: "Italiens Nachrichtenagentur seit 1945: Die Regionalredaktion liefert geprüfte Meldungen in Echtzeit",
  },
  "alto-adige": {
    it: "Il quotidiano in lingua italiana di Bolzano, dal 1945: cronaca, politica e sport della provincia",
    de: "Die italienischsprachige Tageszeitung aus Bozen, seit 1945: Lokales, Politik und Sport aus dem Land",
  },
  "alto-adige-innovazione": {
    it: "Magazine online su innovazione, ricerca, startup e imprese dell'Alto Adige",
    de: "Online-Magazin über Innovation, Forschung, Start-ups und Unternehmen in Südtirol",
  },
  "alto-adige-tv": {
    it: "Tv locale di Bolzano: telegiornale, approfondimenti e programmi sul territorio",
    de: "Lokalsender aus Bozen: Nachrichten, Hintergründe und Sendungen aus dem Land",
  },
  "buongiorno-suedtirol": {
    it: "Portale di notizie in italiano sull'Alto Adige, pubblicato da Praxis Verlag",
    de: "Italienischsprachiges Nachrichtenportal über Südtirol aus dem Praxis Verlag",
  },
  "bz-news-24": {
    it: "Portale online di Bolzano con notizie locali aggiornate durante la giornata",
    de: "Onlineportal aus Bozen mit Lokalnachrichten, den ganzen Tag aktualisiert",
  },
  "corriere-alto-adige": {
    it: "L'edizione locale del Corriere della Sera: politica, economia e cultura dell'Alto Adige",
    de: "Die Lokalausgabe des Corriere della Sera: Politik, Wirtschaft und Kultur aus Südtirol",
  },
  tageszeitung: {
    it: "Quotidiano in lingua tedesca nato nel 1996, voce liberale e critica accanto al Dolomiten",
    de: "Deutschsprachige Tageszeitung seit 1996, die liberale und kritische Stimme neben den Dolomiten",
  },
  dolomiten: {
    it: "Il quotidiano in lingua tedesca più diffuso dell'Alto Adige, in edicola dal 1923",
    de: "Südtirols auflagenstärkste deutschsprachige Tageszeitung, erscheint seit 1923",
  },
  "la-usc-di-ladins": {
    it: "Il settimanale in ladino delle valli dolomitiche, erede di Nos Ladins (1949)",
    de: "Die ladinische Wochenzeitung der Dolomitentäler, Nachfolgerin von Nos Ladins (1949)",
  },
  "la-voce-di-bolzano": {
    it: "Giornale online di Bolzano: cronaca, politica e vita di città",
    de: "Onlinezeitung aus Bozen: Chronik, Politik und Stadtleben",
  },
  "provincia-bolzano": {
    it: "L'ufficio stampa della Provincia: delibere, avvisi e comunicati ufficiali in tre lingue",
    de: "Das Landespresseamt: Beschlüsse, Hinweise und amtliche Mitteilungen in drei Sprachen",
  },
  rttr: {
    it: "Tv regionale con sede a Trento: telegiornale e programmi su Trentino e Alto Adige",
    de: "Regionalsender mit Sitz in Trient: Nachrichten und Sendungen über Trentino und Südtirol",
  },
  "radio-nbc": {
    it: "Radio di Bolzano, «la radio delle Alpi»: musica e notiziari regionali",
    de: "Radiosender aus Bozen, „la radio delle Alpi“: Musik und regionale Nachrichten",
  },
  "rai-suedtirol": {
    it: "Il servizio pubblico Rai in tedesco e ladino: radio, tv e notizie da Bolzano",
    de: "Das öffentlich-rechtliche Programm der Rai auf Deutsch und Ladinisch: Radio, Fernsehen und Nachrichten",
  },
  salto: {
    it: "Piattaforma indipendente e bilingue: giornalismo e contributi della comunità, in italiano e tedesco",
    de: "Unabhängige zweisprachige Plattform: Journalismus und Beiträge der Community, auf Deutsch und Italienisch",
  },
  stol: {
    it: "Il portale di notizie del gruppo Athesia, tra i siti d'informazione più letti in Alto Adige",
    de: "Das Nachrichtenportal der Athesia, eines der meistgelesenen in Südtirol",
  },
  swz: {
    it: "Il settimanale dell'economia altoatesina, in edicola il venerdì da circa un secolo",
    de: "Südtirols Wirtschaftswochenzeitung, erscheint freitags, seit rund hundert Jahren",
  },
  "suedtirol-news": {
    it: "Portale in tedesco con notizie da tutto l'Alto Adige, aggiornato tutto il giorno",
    de: "Deutschsprachiges Portal mit Nachrichten aus ganz Südtirol, rund um die Uhr aktualisiert",
  },
  "tgr-alto-adige": {
    it: "Il telegiornale regionale Rai in italiano, dalla sede di Bolzano",
    de: "Die italienischsprachigen Regionalnachrichten der Rai aus dem Sender Bozen",
  },
  tv33: {
    it: "Nata a Bolzano nel 1981 come Video 33, oggi tv regionale sul canale 19",
    de: "1981 in Bozen als Video 33 gegründet, heute Regionalsender auf Kanal 19",
  },
  "unser-tirol-24": {
    it: "Portale in tedesco con notizie dall'Alto Adige, dal Tirolo e dintorni",
    de: "Deutschsprachiges Portal mit Nachrichten aus Südtirol, Tirol und Umgebung",
  },
  vinschgerwind: {
    it: "Il giornale della Val Venosta: notizie, persone e cultura della valle",
    de: "Die Zeitung für den Vinschgau: Nachrichten, Menschen und Kultur aus dem Tal",
  },
  altoadigemobilita: {
    it: "Il servizio della Provincia per il trasporto pubblico: avvisi, scioperi e cambi d'orario",
    de: "Der Mobilitätsdienst des Landes: Hinweise, Streiks und Fahrplanänderungen",
  },
  "il-dolomiti": {
    it: "Giornale online indipendente di Trento, fondato nel 2016: cronaca, politica e ambiente",
    de: "Unabhängige Onlinezeitung aus Trient, gegründet 2016: Chronik, Politik und Umwelt",
  },
  "il-t-quotidiano": {
    it: "Quotidiano di Trento nato nel 2022, sostenuto da una fondazione senza scopo di lucro",
    de: "Tageszeitung aus Trient, 2022 gegründet und von einer gemeinnützigen Stiftung getragen",
  },
  "l-adige": {
    it: "Lo storico quotidiano di Trento, in edicola dal 1946",
    de: "Die traditionsreiche Tageszeitung aus Trient, erscheint seit 1946",
  },
  // Added December 2026; descriptions follow the Province's media directory and each outlet's own tagline
  barfuss: {
    it: "Il magazine online dell'Alto Adige pensato per i giovani: società, cultura e storie dal territorio",
    de: "Das Südtiroler Online-Magazin für junge Leserinnen und Leser: Gesellschaft, Kultur und Geschichten aus dem Land",
  },
  "sportnews-bz": {
    it: "Il portale sportivo del gruppo Athesia: risultati, cronache e protagonisti dello sport altoatesino",
    de: "Das Sportportal der Athesia: Ergebnisse, Berichte und Köpfe des Südtiroler Sports",
  },
  "der-erker": {
    it: "Il mensile dell'Alta Val d'Isarco: notizie quotidiane da Vipiteno e dai paesi intorno",
    de: "Die Monatszeitschrift für das südliche Wipptal: tägliche Nachrichten aus Sterzing und Umgebung",
  },
  "l-adigetto": {
    it: "Quotidiano online del Trentino Alto Adige: qui arriva solo la sua sezione dedicata all'Alto Adige",
    de: "Onlinezeitung für Trentino-Südtirol: Hier erscheint nur ihre Rubrik über Südtirol",
  },
  franzmagazine: {
    it: "Magazine di cultura e società tra Alto Adige, Trentino e Tirolo, in italiano e tedesco",
    de: "Magazin für Kultur und Gesellschaft in Südtirol, Trentino und Tirol, auf Deutsch und Italienisch",
  },
};

export function initials(name) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

export function createLogo(src, onError) {
  const logo = document.createElement("img");
  logo.className = "logo";
  logo.alt = "";
  logo.width = 20;
  logo.height = 20;
  logo.loading = "lazy";
  logo.decoding = "async";
  logo.addEventListener("error", () => {
    logo.remove();
    onError?.();
  }, { once: true });
  logo.src = src;
  return logo;
}

/* Lucide icons (ISC licence); circles are written as two arcs so every shape is a <path> */
const ICON_PATHS = {
  "arrow-up-right": ["M7 7h10v10", "M7 17 17 7"],
  "arrow-right": ["M5 12h14", "m12 5 7 7-7 7"],
  check: ["M20 6 9 17l-5-5"],
  "map-pin": ["M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0", "M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0"],
  search: ["m21 21-4.34-4.34", "M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0"],
  rss: ["M4 11a9 9 0 0 1 9 9", "M4 4a16 16 0 0 1 16 16", "M4 19a1 1 0 1 0 2 0a1 1 0 1 0-2 0"],
  languages: ["m5 8 6 6", "m4 14 6-6 2-3", "M2 5h12", "M7 2h1", "m22 22-5-10-5 10", "M14 18h6"],
  x: ["M18 6 6 18", "m6 6 12 12"],
};

/** A Lucide icon as inline SVG, drawn in the colour of the text around it. */
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

/** Sets a control's label followed by an icon, replacing what was there. */
export function labelWithIcon(element, label, name) {
  element.replaceChildren(document.createTextNode(`${label} `), icon(name));
}

/** Marks a link to an outlet, so the anonymous click count can say which newsrooms readers reach. */
export function tagOutbound(link, source, topic) {
  link.dataset.outlet = source;
  if (topic) link.dataset.topic = topic;
}

/** Every outlet gets a card: who they are, how much they wrote today, a way to their site and to their stories. */
export function createNewsroom(source, { text, uiLanguage, onOnlySource, headingLevel = 4 }) {
  const item = document.createElement("li");
  item.className = "newsroom";

  const badge = document.createElement("span");
  badge.className = "newsroom__badge";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = initials(source.name);
  if (source.logoUrl) {
    badge.classList.add("newsroom__badge--logo");
    badge.append(createLogo(source.logoUrl, () => badge.classList.remove("newsroom__badge--logo")));
  }

  const body = document.createElement("div");
  body.className = "newsroom__body";
  const name = document.createElement(`h${headingLevel}`);
  name.className = "newsroom__name";
  name.translate = false;
  name.textContent = source.name;
  const meta = document.createElement("p");
  meta.className = "newsroom__meta";
  const type = text.sourceTypes[source.type];
  const stories = source.articlesToday > 0 ? text.newsroomStories(source.articlesToday) : text.newsroomQuiet;
  meta.textContent = type ? `${type} · ${stories}` : stories;
  body.append(name, meta);
  const aboutLine = NEWSROOM_ABOUT[source.slug]?.[uiLanguage];
  if (aboutLine) {
    const about = document.createElement("p");
    about.className = "newsroom__about";
    about.textContent = aboutLine;
    body.append(about);
  }

  const actions = document.createElement("div");
  actions.className = "newsroom__actions";
  const visit = document.createElement("a");
  visit.className = "newsroom__visit";
  visit.href = source.baseUrl;
  visit.target = "_blank";
  visit.rel = "noopener";
  visit.setAttribute("aria-describedby", "new-tab-hint");
  labelWithIcon(visit, text.visitSite, "arrow-up-right");
  visit.setAttribute("aria-label", `${text.visitSite}: ${source.name}`);
  tagOutbound(visit, source.slug, "homepage");
  const only = document.createElement("button");
  only.type = "button";
  only.className = "newsroom__only";
  only.textContent = text.onlyThisSource;
  only.setAttribute("aria-label", `${text.onlyThisSource}: ${source.name}`);
  only.addEventListener("click", () => onOnlySource(source.slug));
  actions.append(visit, only);

  // The outlet's full logo, on a paper plate, when we have it; the square icon otherwise
  if (source.wordmarkUrl) {
    const plate = document.createElement("span");
    plate.className = "newsroom__plate";
    plate.setAttribute("aria-hidden", "true");
    const wordmark = document.createElement("img");
    wordmark.src = source.wordmarkUrl;
    wordmark.alt = "";
    wordmark.loading = "lazy";
    wordmark.decoding = "async";
    // Square marks (ANSA, il T, BZ News 24) get more height, so they weigh as much as the long wordmarks
    wordmark.addEventListener("load", () => {
      if (wordmark.naturalWidth / wordmark.naturalHeight < 1.6) plate.classList.add("newsroom__plate--square");
    }, { once: true });
    wordmark.addEventListener("error", () => {
      plate.remove();
      item.classList.remove("newsroom--wordmark");
    }, { once: true });
    plate.append(wordmark);
    item.classList.add("newsroom--wordmark");
    item.append(plate);
  }
  item.append(badge, body, actions);
  return item;
}
