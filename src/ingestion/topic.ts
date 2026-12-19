/**
 * Sorts a story into one of the home page's topics. Most outlets put the section in the URL
 * (/sport/, /chronik/, /italia-mondo/…); the feed's own categories come next, and the headline's
 * words are the last resort. A story that fits none stays without a topic.
 */
import { createKeywordMatcher, SOUTH_TYROL_KEYWORDS } from "./region-filter.js";

export const TOPICS = ["cronaca", "politica", "economia", "sport", "cultura", "societa", "mondo"] as const;
export type Topic = (typeof TOPICS)[number];

/** Section names as they appear in URLs and feed categories, already lowercased and without accents. */
const SECTION_TOPICS: ReadonlyArray<readonly [Topic, readonly string[]]> = [
  // altoadige.it's national agency sections (food, travel, press releases…) are not local news
  ["mondo", ["terra-e-gusto", "viaggiart", "business-wire", "salute-e-benessere", "scienza-e-tecnica", "ambiente-ed-energia", "speciali", "italia-mondo", "mondo", "esteri", "welt", "ausland", "italien", "international", "nazionale", "politik-welt"]],
  ["sport", ["sport", "calcio", "fussball", "hockey", "eishockey", "wintersport", "ski", "sci", "radsport", "ciclismo", "tennis", "motorsport"]],
  ["cronaca", ["cronaca", "chronik", "blaulicht", "polizia", "unfall", "unfaelle", "incidenti", "giudiziaria", "gericht"]],
  ["politica", ["politica", "politik", "landtag", "consiglio-provinciale", "elezioni", "wahlen", "gemeinderat"]],
  ["economia", ["economia", "wirtschaft", "business", "finanza", "finanzen", "lavoro", "arbeit", "tourismus", "turismo", "landwirtschaft", "agricoltura"]],
  ["cultura", ["cultura", "kultur", "spettacoli", "spettacolo", "unterhaltung", "leute", "eventi", "events", "musica", "musik", "cinema", "film", "freizeit", "tempo-libero", "libri", "theater", "teatro"]],
  ["societa", ["societa", "gesellschaft", "salute", "gesundheit", "ambiente", "umwelt", "scienza", "wissen", "scuola", "schule", "bildung", "giovani", "jugend", "soziales", "sociale", "mein-gemeindeblatt", "valedes-ladines"]],
];

/** Headline words, checked in this order: the first topic with a match wins. Lowercase, no accents, ß as ss. */
const TITLE_TOPICS: ReadonlyArray<readonly [Topic, RegExp]> = [
  ["sport", /\b(calcio|hockey|serie [abc]|campionato|partita|allenatore|slalom|discesa libera|biathlon|coppa del mondo|weltcup|olimpiad\w*|olympi\w*|fc s(ue|u)dtirol|hcb|foxes|tennis|sinner|fussball|eishockey|skirenn\w*|abfahrt|riesentorlauf|meisterschaft|ciclismo|giro d'italia|maratona|pallavolo|basket|rodel\w*|slittino)\b/],
  ["cronaca", /\b(incidente|incidenti|arrestat\w*|arresto|denunciat\w*|carabinieri|polizia|questura|furto|rapina|morto|morta|morti|ferit[oaie]|soccors\w*|incendio|droga|processo|condannat\w*|tribunale|sentenza|omicidio|aggression\w*|truffa|unfall|verletzt\w*|tot|tote|toedlich\w*|festgenommen|polizei|feuerwehr|brand|diebstahl|raub|gericht|urteil|prozess|bergrettung|lawine|valanga|vermisst\w*|dispers[oaie])\b/],
  ["politica", /\b(giunta|consiglio provinciale|consiglio comunale|landtag|landesregierung|landeshauptmann|landesrat|landesraetin|assessore|assessora|sindaco|sindaca|buergermeister\w*|gemeinderat|kompatscher|svp|team k|elezioni|wahl|wahlen|referendum|governo|regierung|ministro|minister\w*|parlamento|partito|partei|opposizione|opposition|mozione|beschluss|delibera)\b/],
  ["economia", /\b(economia|wirtschaft|aziend\w*|impres[ae]|unternehm\w*|lavoro|occupazione|disoccupazione|sindacat\w*|gewerkschaft\w*|sciopero|streik|generalstreik|inflazione|inflation|prezzi|preise|turismo|tourismus|pernottamenti|banca|mercato|export|fatturato|umsatz|investiment\w*|investition\w*|mieten|affitti|immobili\w*|agricoltura|landwirtschaft|handwerk|artigian\w*)\b/],
  ["cultura", /\b(mostra|ausstellung|concerto|konzert|festival|teatro|theater|museo|museum|libro|buch|film|cinema|kino|musica|musik|spettacolo|artista|kuenstler\w*|cultura|kultur|mercatin[oi]|christkindlmarkt|weihnachtsmarkt|presepe|tradizion\w*|brauchtum)\b/],
  ["societa", /\b(scuola|scuole|schule|schulen|studenti|schueler\w*|universita|unibz|universitaet|giovani|jugend\w*|bambini|kinder|famiglia|famili\w*|anziani|senioren|ospedale|krankenhaus|sanita|sanitari[ao]|gesundheit\w*|medici|aerzte|pazienti|ambiente|umwelt|clima|klima|volontari\w*|ehrenamt\w*|inclusione|inklusion|caritas|migranti|migration|wohnen)\b/],
];

/**
 * Places and names that mark a story as national or foreign. A story that names one of them and no
 * South Tyrolean place is "Italia e mondo", whatever section the outlet filed it under.
 */
const ELSEWHERE_KEYWORDS = [
  "gaza", "israele", "israel", "palestina", "russia", "russland", "ucraina", "ukraine", "usa", "stati uniti",
  "trump", "putin", "biden", "cina", "china", "giappone", "japan", "india", "indien", "iran", "siria", "syrien",
  "libano", "libanon", "francia", "frankreich", "spagna", "spanien", "polonia", "polen", "turchia", "turkei",
  "grossbritannien", "gran bretagna", "regno unito", "brasile", "brasilien", "venezuela", "messico", "mexiko",
  "indonesia", "indonesien", "africa", "afrika", "haiti", "washington", "mosca", "moskau", "kiev", "kyjiw",
  "londra", "london", "parigi", "paris", "berlino", "berlin", "bruxelles", "brussel", "wien", "vienna",
  "milano", "mailand", "roma", "rom", "napoli", "neapel", "torino", "turin", "palermo", "firenze", "florenz",
  "nato", "onu", "musk", "tesla", "openai", "nasdaq", "wall street", "hollywood", "golden globe",
];

const isSouthTyrolean = createKeywordMatcher(SOUTH_TYROL_KEYWORDS);
const isElsewhere = createKeywordMatcher(ELSEWHERE_KEYWORDS);

/** True when the text names a South Tyrolean place, institution or figure. */
export function mentionsSouthTyrol(text: string): boolean {
  return isSouthTyrolean(text);
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`]/g, "'");
}

function sectionTopic(section: string): Topic | null {
  const normalized = normalize(section).trim().replace(/\s+/g, "-");
  for (const [topic, names] of SECTION_TOPICS) if (names.includes(normalized)) return topic;
  return null;
}

function urlTopic(url: string): Topic | null {
  let segments: string[];
  try {
    segments = new URL(url).pathname.split("/").filter(Boolean);
  } catch {
    return null;
  }
  // The last segment is the article's own slug: its words belong to the headline, not to a section
  for (const segment of segments.slice(0, -1)) {
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      // Malformed escape: match the raw segment
    }
    const topic = sectionTopic(decoded);
    if (topic) return topic;
  }
  return null;
}

function titleTopic(title: string): Topic | null {
  const normalized = normalize(title);
  for (const [topic, pattern] of TITLE_TOPICS) if (pattern.test(normalized)) return topic;
  return null;
}

export function classifyTopic(input: {
  url: string;
  title: string;
  summary?: string | null;
  categories?: readonly string[];
}): Topic | null {
  let section = urlTopic(input.url);
  for (const category of input.categories ?? []) section ??= sectionTopic(category);
  // Several outlets file every local story under "cronaca"/"Chronik": the headline can be more precise
  const topic = section === "cronaca" ? (titleTopic(input.title) ?? section) : (section ?? titleTopic(input.title));
  if (topic === null || topic === "mondo") return topic;
  // A "local" section that tells a story from elsewhere (Gaza under Chronik, Milan under Sport) is world news
  const text = `${input.title} ${input.summary ?? ""}`;
  if (isElsewhere(input.title) && !isSouthTyrolean(text)) return "mondo";
  return topic;
}
