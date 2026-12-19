/**
 * Finds the South Tyrolean municipalities and districts a story is about, from its headline, summary
 * and URL. The result is a list of tags (municipality and district slugs from gazetteer.ts) that the
 * ingestion stores with the article, so the page can show "news from Merano" with one indexed query.
 *
 * Three signals, from the most to the least deliberate:
 * 1. URL sections that name a place: STOL's "Mein Gemeindeblatt" (/gemeinde-plaus/), Alto Adige's
 *    local desks (/cronaca/merano/), La Usc's valleys (/gherdeina/). An editor chose them.
 * 2. Safe names anywhere in the text, compared after normalisation (case, umlauts, accents).
 * 3. Ambiguous names only in the exact written form or after a preposition of place (see gazetteer.ts).
 *
 * Before looking, the text loses what names a place without being about it: the newsroom's dateline
 * ("Bozen – …", "(ANSA) - BOLZANO, 19 DIC -"), province-wide bodies named after the capital
 * ("Provincia di Bolzano", "Landesgericht Bozen") and the hospital an injured person is taken to.
 * Measured on the stored stories, these made a quarter of all "Bolzano" tags.
 */
import { AREAS, DISTRICTS, MUNICIPALITIES, PLACE_PREPOSITIONS, type Alias } from "./gazetteer.js";

/**
 * Lowercase, German umlauts spelled out (ü → ue, as URLs and some writers do), other accents dropped,
 * punctuation turned into spaces. "Völs am Schlern" and the URL slug "voels-am-schlern" meet here.
 */
export function normalizePlaceText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * A dateline at the start of a summary names the newsroom's desk, usually the capital, not the story's
 * place: "Bozen – Der Dachverband…", "Bozen/Padua – …", "(ANSA) - BOLZANO, 19 DIC - …".
 */
const DESK_DATELINE = /^\s*(?:\(ANSA\)\s*[-–]\s*)?(?:BOLZANO|BOZEN|Bolzano|Bozen)(?:\s*\/\s*\p{L}+)?(?:\s*,\s*\d{1,2}\s+\p{L}{3,}\.?)?\s*[-–]\s+/u;

/**
 * Phrases that contain a place name without placing the story there, matched on normalised text:
 * bodies whose reach is the whole province, roads and parks that cross many municipalities, and the
 * hospital a patient is taken to after an accident somewhere else.
 */
const NOT_A_PLACE: readonly RegExp[] = [
  /\b(?:provincia(?: autonoma)?|tribunale(?: per i minorenni)?|procura(?: della repubblica)?|questura|prefettura|camera di commercio|diocesi|corte d appello)(?: (?:di|della|del|dell))? (?:bolzano|alto adige)\b/g,
  /\b(?:autonome provinz|provinz|landesgericht|staatsanwaltschaft|quaestur|handelskammer|dioezese|regierungskommissariat)(?: in)? bozen\b/g,
  /\b(?:bozen brixen|bolzano bressanone)\b/g,
  /\b(?:strada statale|statale|strada|ss ?38)(?: n ?38)? dello stelvio\b/g,
  /\b(?:parco nazionale dello stelvio|nationalpark stilfser joch|stilfser joch nationalpark)\b/g,
  /\b(?:ins|in das) (?:bozner|meraner|brixner|brunecker) krankenhaus\b/g,
  /\b(?:ins|in das) krankenhaus (?:von )?(?:bozen|meran|brixen|bruneck|schlanders|sterzing|innichen)\b/g,
  /\b(?:all|nell|dall) ospedale (?:san maurizio )?(?:di )?(?:bolzano|merano|bressanone|brunico|silandro|vipiteno|san candido)\b/g,
  /\b(?:al|dal) san maurizio\b/g,
];

/** Sections whose name is the newsroom, not where the story happened (RAI's regional desk is "tgr/bolzano"). */
const DESK_HOSTS = ["rainews.it"];

/** STOL prefixes the municipality in its bulletin URLs: "gemeinde-", "marktgemeinde-", "stadtgemeinde-". */
const MUNICIPAL_PREFIX = /^(?:stadt|markt)?gemeinde-/;

interface LooseRule {
  pattern: RegExp;
  tags: readonly string[];
}

interface PlaceIndex {
  /** Normalised safe name → tags. */
  plain: Map<string, Set<string>>;
  /** One pattern over every safe name, longest first so "rio di pusteria" wins over "pusteria". */
  plainPattern: RegExp;
  /** Ambiguous names: each checked on the original text. */
  loose: LooseRule[];
  /** Normalised ambiguous names, trusted only as a whole URL section (e.g. /gemeinde-abtei/). */
  sections: Map<string, Set<string>>;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A phrase as a pattern where any run of spaces may separate its words. */
function phrasePattern(phrase: string): string {
  return phrase.split(/\s+/).map(escapeRegExp).join("\\s+");
}

/** "in" → "[Ii]n": a headline may start with the preposition. */
function prepositionPattern(preposition: string): string {
  const [first = "", ...rest] = preposition;
  const head = first.toUpperCase() === first.toLowerCase() ? escapeRegExp(first) : `[${first.toUpperCase()}${first.toLowerCase()}]`;
  return head + phrasePattern(rest.join(""));
}

const NOT_A_LETTER_BEFORE = "(?<![\\p{L}\\p{N}])";
const NOT_A_LETTER_AFTER = "(?![\\p{L}\\p{N}])";

function addTo(map: Map<string, Set<string>>, key: string, tags: readonly string[]): void {
  if (!key) return;
  const set = map.get(key) ?? new Set<string>();
  for (const tag of tags) set.add(tag);
  map.set(key, set);
}

function buildIndex(): PlaceIndex {
  const plain = new Map<string, Set<string>>();
  const sections = new Map<string, Set<string>>();
  const loose: LooseRule[] = [];

  const register = (alias: Alias, tags: readonly string[]) => {
    if (typeof alias === "string") {
      addTo(plain, normalizePlaceText(alias), tags);
      return;
    }
    if ("exact" in alias) {
      loose.push({ pattern: new RegExp(`${NOT_A_LETTER_BEFORE}${phrasePattern(alias.exact)}${NOT_A_LETTER_AFTER}`, "u"), tags });
      addTo(sections, normalizePlaceText(alias.exact), tags);
      return;
    }
    const prepositions = (alias.prepositions ?? PLACE_PREPOSITIONS).map(prepositionPattern).join("|");
    const exclusion = alias.notFollowedBy ? `(?!${alias.notFollowedBy})` : "";
    loose.push({
      pattern: new RegExp(`${NOT_A_LETTER_BEFORE}(?:${prepositions})\\s+${phrasePattern(alias.after)}${NOT_A_LETTER_AFTER}${exclusion}`, "u"),
      tags,
    });
    addTo(sections, normalizePlaceText(alias.after), tags);
  };

  for (const district of DISTRICTS) for (const alias of district.aliases) register(alias, [district.slug]);
  for (const municipality of MUNICIPALITIES) {
    for (const alias of municipality.aliases) register(alias, [municipality.slug]);
    // A URL section may use any official name, even one too ambiguous for running text ("gemeinde-ritten")
    for (const name of [municipality.name.it, municipality.name.de, municipality.name.lld]) {
      if (name) addTo(sections, normalizePlaceText(name), [municipality.slug]);
    }
  }
  for (const area of AREAS) for (const alias of area.aliases) register(alias, area.municipalities);

  const alternatives = [...plain.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  const plainPattern = new RegExp(`(?<=^| )(?:${alternatives.join("|")})(?= |$)`, "g");
  return { plain, plainPattern, loose, sections };
}

let index: PlaceIndex | undefined;

function placeIndex(): PlaceIndex {
  index ??= buildIndex();
  return index;
}

function placesInUrl(url: string, found: Set<string>): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (DESK_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))) return;

  const { plain, sections } = placeIndex();
  // The last segment is the article's own slug, made of headline words: the text check covers it
  const segments = parsed.pathname.split("/").filter(Boolean).slice(0, -1);
  for (const segment of segments) {
    const name = normalizePlaceText(decodeURIComponent(segment).replace(MUNICIPAL_PREFIX, ""));
    for (const tag of plain.get(name) ?? sections.get(name) ?? []) found.add(tag);
  }
}

export interface PlaceSource {
  title: string;
  summary?: string | null;
  url?: string;
}

/** Headline and summary as one text, without the desk's dateline. */
function storyText({ title, summary }: PlaceSource): string {
  return `${title} ${(summary ?? "").replace(DESK_DATELINE, "")}`;
}

/**
 * The place tags of a story, sorted: municipality and district slugs from the headline, the summary
 * and, when given, the outlet's own URL sections.
 */
export function findPlaces(story: PlaceSource): string[] {
  const { plain, plainPattern, loose } = placeIndex();
  const found = new Set<string>();
  const text = storyText(story);

  const normalized = NOT_A_PLACE.reduce((value, phrase) => value.replace(phrase, " "), normalizePlaceText(text));
  for (const match of normalized.matchAll(plainPattern)) {
    for (const tag of plain.get(match[0]) ?? []) found.add(tag);
  }
  for (const rule of loose) {
    if (rule.pattern.test(text)) for (const tag of rule.tags) found.add(tag);
  }
  if (story.url) placesInUrl(story.url, found);

  return [...found].sort();
}
