import { normalizeTitle } from "./deduplication.js";

/**
 * Toponyms used to keep only Alto Adige / Südtirol items from regional feeds
 * that also cover Trentino. Matched as whole words after normalization.
 */
export const SOUTH_TYROL_KEYWORDS = [
  "alto adige", "sudtirol", "suedtirol", "south tyrol", "provincia di bolzano", "landtag",
  "bolzano", "bozen", "merano", "meran", "bressanone", "brixen", "brunico", "bruneck",
  "laives", "leifers", "appiano", "eppan", "vipiteno", "sterzing", "chiusa", "klausen",
  "silandro", "schlanders", "malles", "mals", "egna", "neumarkt", "caldaro", "kaltern",
  "ortisei", "st ulrich", "selva gardena", "wolkenstein", "val gardena", "groden", "grodental",
  "val badia", "gadertal", "corvara", "san candido", "innichen", "dobbiaco", "toblach",
  "val pusteria", "pustertal", "val venosta", "vinschgau", "burgraviato", "burggrafenamt",
  "bassa atesina", "unterland", "oltradige", "uberetsch", "salto sciliar", "schlern",
  "kompatscher", "svp", "sasa", "brennero", "brenner",
];

export function createKeywordMatcher(keywords: readonly string[]): (text: string) => boolean {
  const normalizedKeywords = keywords.map(normalizeTitle).filter(Boolean);
  if (normalizedKeywords.length === 0) return () => true;

  const pattern = new RegExp(`(?:^| )(?:${normalizedKeywords.map(escapeRegExp).join("|")})(?: |$)`);
  return (text) => pattern.test(normalizeTitle(text));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
