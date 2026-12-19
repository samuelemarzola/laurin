import type { Language } from "../db/schema.js";

/**
 * Some portals (SALTO, UnserTirol24) publish Italian and German in one feed.
 * Function words that exist in only one of the two languages are enough to tell them apart.
 */
const FUNCTION_WORDS = {
  it: new Set([
    "il", "lo", "la", "gli", "le", "di", "del", "della", "dei", "delle", "degli", "che", "e", "è",
    "un", "una", "uno", "per", "con", "non", "sono", "al", "alla", "allo", "ai", "nel", "nella",
    "da", "dal", "dalla", "sul", "sulla", "anche", "come", "più", "ha", "hanno", "tra", "fra",
    "questo", "questa", "dopo", "ma", "si", "cosa", "oggi",
  ]),
  de: new Set([
    "der", "die", "das", "und", "ist", "nicht", "ein", "eine", "einen", "einem", "dem", "den", "des",
    "mit", "von", "für", "auf", "im", "zu", "zum", "zur", "sich", "auch", "bei", "nach", "wird",
    "werden", "hat", "haben", "aus", "über", "wie", "noch", "sind", "vor", "am", "beim", "gegen",
    "heute", "nur", "wurde",
  ]),
} as const;

const MIN_HITS = 2;
const MIN_RATIO = 2;

export function detectLanguage(text: string): "it" | "de" | null {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  let it = 0;
  let de = 0;
  for (const word of words) {
    if (FUNCTION_WORDS.it.has(word)) it++;
    if (FUNCTION_WORDS.de.has(word)) de++;
  }

  if (it >= MIN_HITS && it >= de * MIN_RATIO) return "it";
  if (de >= MIN_HITS && de >= it * MIN_RATIO) return "de";
  return null;
}

/** The feed's language wins unless the text clearly says otherwise; Ladin feeds are never relabelled. */
export function resolveLanguage(feedLanguage: Language, text: string): Language {
  if (feedLanguage === "lld") return feedLanguage;
  return detectLanguage(text) ?? feedLanguage;
}
