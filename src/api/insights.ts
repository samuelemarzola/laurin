import { and, eq, gt, lte } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type { Database } from "../db/client.js";
import { articles, sources, type Language } from "../db/schema.js";
import { normalizeTitle } from "../ingestion/deduplication.js";
import { createKeywordMatcher, SOUTH_TYROL_KEYWORDS } from "../ingestion/region-filter.js";
import { classifyTopic, TOPICS, type Topic } from "../ingestion/topic.js";

/**
 * The data desk: what Laurin can say about local news from the articles it holds (the last
 * seven days). Everything is counted from stored titles and timestamps; nothing is estimated.
 */

const TIME_ZONE = "Europe/Rome";
const DAY_MS = 86_400_000;
const CACHE_MS = 5 * 60_000;
/** Publish-to-Laurin delays beyond this are backlog imports, not the pipeline's speed */
const MAX_LAG_MINUTES = 12 * 60;
const TOP_WORDS = 12;
const TOP_PLACES = 10;

export interface InsightRow {
  title: string;
  summary: string | null;
  url: string;
  category: string | null;
  language: Language;
  publishedAt: Date;
  publishedAtEstimated: boolean;
  fetchedAt: Date;
  hasImage: boolean;
  source: string;
}

export interface Insights {
  generatedAt: string;
  windowDays: number;
  totals: { last24h: number; last7d: number; withImage24h: number; sourcesActive24h: number; sourcesTotal7d: number };
  /** Minutes from the newsroom's timestamp to Laurin's copy */
  lag: { median: number | null; p90: number | null; sample: number };
  /** Local days, oldest first, each with 24 hourly counts in Bolzano time */
  heatmap: { day: string; hours: number[] }[];
  sources: { name: string; last24h: number; last7d: number; medianLag: number | null; languages: Language[] }[];
  topics: { topic: Topic | "none"; count: number }[];
  places: { name: string; count: number }[];
  words: Record<"it" | "de", { word: string; count: number }[]>;
}

/* ---------- Time ---------- */

const localParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

function localDayAndHour(date: Date): { day: string; hour: number } {
  const parts = Object.fromEntries(localParts.formatToParts(date).map((part) => [part.type, part.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

function percentile(sorted: number[], share: number): number | null {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1));
  return sorted[index] ?? null;
}

/* ---------- Words & places ---------- */

const STOPWORDS = new Set(
  [
    // Italiano
    "della delle degli dello nella nelle negli nello sulla sulle sugli sullo alla alle agli allo dalla dalle dagli dallo",
    "come anche dopo prima sono essere stato stata stati state sara viene vengono fare fatto ancora oggi ieri domani",
    "questo questa questi queste quello quella quelli quelle tutti tutte tutto contro verso senza perche quando dove",
    "molto solo nuovo nuova nuovi nuove anni anno oltre fino ecco ogni altri altre altro altra mentre dell nell sull",
    "dall parte grande primo secondo cosa loro suoi anzi pero quasi sempre giorni",
    "alto adige altoatesino altoatesina altoatesini sudtirolo provincia",
    // Deutsch
    "nicht sich sind wird werden wurde wurden einen einem einer eines eine dass auch nach noch uber unter beim mehr",
    "schon sein seine seinen ihre ihren dieser diese dieses gegen zwischen durch heute gestern morgen jetzt ohne",
    "sowie bereits alle viele neue neuen neuer neues jahr jahre jahren erste ersten gibt haben hatte kann soll will",
    "muss wieder immer aber oder weil wenn sudtirol sudtiroler sudtirols land landes zwei drei vier ihr ihm",
    "mehrere einige knapp rund bald ganz sehr hier dort dabei damit worden sollen konnen mussen geht steht feiert feiern zeigt bringt neuer gibt",
    // Months, which say when rather than what
    "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre",
    "januar februar marz april juni juli august september oktober november dezember",
  ]
    .join(" ")
    .split(" "),
);

/** Headline words worth counting: four letters or more, no stopwords, no figures. */
export function headlineWords(title: string): string[] {
  return normalizeTitle(title)
    .split(" ")
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word) && !/\d/.test(word));
}

/** The province's towns with their Italian and German names (and the Ladin one where it is used). */
const PLACES: { name: string; keys: string[] }[] = [
  { name: "Bolzano · Bozen", keys: ["bolzano", "bozen", "bozner"] },
  { name: "Merano · Meran", keys: ["merano", "meran", "meraner"] },
  { name: "Bressanone · Brixen", keys: ["bressanone", "brixen", "brixner"] },
  { name: "Brunico · Bruneck", keys: ["brunico", "bruneck", "brunecker"] },
  { name: "Laives · Leifers", keys: ["laives", "leifers"] },
  { name: "Appiano · Eppan", keys: ["appiano", "eppan"] },
  { name: "Lana", keys: ["lana"] },
  { name: "Caldaro · Kaltern", keys: ["caldaro", "kaltern"] },
  { name: "Vipiteno · Sterzing", keys: ["vipiteno", "sterzing"] },
  { name: "Chiusa · Klausen", keys: ["chiusa", "klausen"] },
  { name: "Silandro · Schlanders", keys: ["silandro", "schlanders"] },
  { name: "Malles · Mals", keys: ["malles", "mals"] },
  { name: "Naturno · Naturns", keys: ["naturno", "naturns"] },
  { name: "Egna · Neumarkt", keys: ["egna", "neumarkt"] },
  { name: "Renon · Ritten", keys: ["renon", "ritten"] },
  { name: "Castelrotto · Kastelruth", keys: ["castelrotto", "kastelruth"] },
  { name: "Ortisei · Urtijëi", keys: ["ortisei", "st ulrich", "urtijei"] },
  { name: "Selva · Sëlva", keys: ["selva gardena", "wolkenstein"] },
  { name: "Corvara", keys: ["corvara"] },
  { name: "San Candido · Innichen", keys: ["san candido", "innichen"] },
  { name: "Dobbiaco · Toblach", keys: ["dobbiaco", "toblach"] },
  { name: "Sesto · Sexten", keys: ["sesto pusteria", "sexten"] },
  { name: "Sarentino · Sarntal", keys: ["sarentino", "sarntal", "sarnthein"] },
  { name: "Salorno · Salurn", keys: ["salorno", "salurn"] },
  { name: "Brennero · Brenner", keys: ["brennero", "brenner"] },
  { name: "Glorenza · Glurns", keys: ["glorenza", "glurns"] },
  { name: "Valdaora · Olang", keys: ["valdaora", "olang"] },
  { name: "Campo Tures · Sand in Taufers", keys: ["campo tures", "sand in taufers"] },
];

const PLACE_MATCHERS = PLACES.map((place) => ({ name: place.name, matches: createKeywordMatcher(place.keys) }));

// Place names already have their own ranking: keep them out of the words
for (const key of [...PLACES.flatMap((place) => place.keys), ...SOUTH_TYROL_KEYWORDS, "trentino", "tirol", "tirolo", "groden", "trient", "trento", "innsbruck"]) {
  for (const word of normalizeTitle(key).split(" ")) STOPWORDS.add(word);
}

/* ---------- Computation ---------- */

export function computeInsights(rows: InsightRow[], now = new Date()): Insights {
  const since24h = now.getTime() - DAY_MS;
  const recent = rows.filter((row) => row.publishedAt.getTime() > since24h);

  // Lag: real timestamps only, and only what the pipeline picked up within a few hours
  const lagOf = (row: InsightRow): number | null => {
    if (row.publishedAtEstimated) return null;
    const lag = (row.fetchedAt.getTime() - row.publishedAt.getTime()) / 60_000;
    return lag >= 0 && lag <= MAX_LAG_MINUTES ? lag : null;
  };
  const lags = rows
    .map(lagOf)
    .filter((lag): lag is number => lag !== null)
    .sort((a, b) => a - b);

  // Heatmap: the last seven local days, today included
  const days: string[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = localDayAndHour(new Date(now.getTime() - offset * DAY_MS)).day;
    if (!days.includes(day)) days.push(day);
  }
  const heatmap = new Map(days.map((day) => [day, Array.from({ length: 24 }, () => 0)]));
  for (const row of rows) {
    const { day, hour } = localDayAndHour(row.publishedAt);
    const hours = heatmap.get(day);
    if (hours) hours[hour] = (hours[hour] ?? 0) + 1;
  }

  // Newsrooms
  const bySource = new Map<string, { last24h: number; last7d: number; lags: number[]; languages: Set<Language> }>();
  for (const row of rows) {
    const entry = bySource.get(row.source) ?? { last24h: 0, last7d: 0, lags: [], languages: new Set<Language>() };
    entry.last7d += 1;
    if (row.publishedAt.getTime() > since24h) entry.last24h += 1;
    entry.languages.add(row.language);
    const lag = lagOf(row);
    if (lag !== null) entry.lags.push(lag);
    bySource.set(row.source, entry);
  }
  const sourceList = [...bySource.entries()]
    .map(([name, entry]) => {
      const median = percentile(entry.lags.sort((a, b) => a - b), 0.5);
      return {
        name,
        last24h: entry.last24h,
        last7d: entry.last7d,
        medianLag: median === null ? null : Math.round(median),
        languages: [...entry.languages].sort(),
      };
    })
    .sort((a, b) => b.last24h - a.last24h || b.last7d - a.last7d || a.name.localeCompare(b.name));

  // Topics, assigned exactly as the front page assigns them
  const topicCounts = new Map<Topic | "none", number>();
  for (const row of recent) {
    const topic =
      classifyTopic({ url: row.url, title: row.title, summary: row.summary, categories: row.category ? [row.category] : [] }) ?? "none";
    topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
  }
  const topics = [...TOPICS, "none" as const]
    .map((topic) => ({ topic, count: topicCounts.get(topic) ?? 0 }))
    .sort((a, b) => b.count - a.count);

  // Towns named in headlines over the week (summaries often open with a dateline, which would count the newsroom's seat)
  const places = PLACE_MATCHERS.map((place) => ({
    name: place.name,
    count: rows.filter((row) => place.matches(row.title)).length,
  }))
    .filter((place) => place.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_PLACES);

  // Words of the day, counted once per headline on their folded form, shown as the headlines write them
  const words = { it: new Map<string, number>(), de: new Map<string, number>() };
  const spellings = new Map<string, Map<string, number>>();
  for (const row of recent) {
    const bucket = row.language === "de" ? words.de : row.language === "it" ? words.it : null;
    if (!bucket) continue;
    for (const word of new Set(headlineWords(row.title))) bucket.set(word, (bucket.get(word) ?? 0) + 1);
    for (const original of row.title.match(/[\p{L}\p{N}]+/gu) ?? []) {
      const folded = normalizeTitle(original);
      const forms = spellings.get(folded) ?? new Map<string, number>();
      forms.set(original, (forms.get(original) ?? 0) + 1);
      spellings.set(folded, forms);
    }
  }
  const spelling = (folded: string): string => {
    const forms = [...(spellings.get(folded) ?? new Map<string, number>()).entries()];
    // The commonest spelling; headlines in capitals do not count, and on a tie the lower-case one wins
    const rank = ([form, count]: [string, number]) => (form === form.toUpperCase() && form.length > 1 ? -1 : count + (form === form.toLowerCase() ? 0.5 : 0));
    forms.sort((a, b) => rank(b) - rank(a));
    return forms[0]?.[0] ?? folded;
  };
  const topWords = (bucket: Map<string, number>) =>
    [...bucket.entries()]
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, TOP_WORDS)
      .map(([word, count]) => ({ word: spelling(word), count }));

  return {
    generatedAt: now.toISOString(),
    windowDays: 7,
    totals: {
      last24h: recent.length,
      last7d: rows.length,
      withImage24h: recent.filter((row) => row.hasImage).length,
      sourcesActive24h: sourceList.filter((source) => source.last24h > 0).length,
      sourcesTotal7d: sourceList.length,
    },
    lag: {
      median: lags.length ? Math.round(percentile(lags, 0.5) ?? 0) : null,
      p90: lags.length ? Math.round(percentile(lags, 0.9) ?? 0) : null,
      sample: lags.length,
    },
    heatmap: days.map((day) => ({ day, hours: heatmap.get(day) ?? [] })),
    sources: sourceList,
    topics,
    places,
    words: { it: topWords(words.it), de: topWords(words.de) },
  };
}

async function loadRows(db: Database, now: Date): Promise<InsightRow[]> {
  const rows = await db
    .select({
      title: articles.title,
      summary: articles.summary,
      url: articles.url,
      category: articles.category,
      language: articles.language,
      publishedAt: articles.publishedAt,
      publishedAtEstimated: articles.publishedAtEstimated,
      fetchedAt: articles.fetchedAt,
      imageUrl: articles.imageUrl,
      source: sources.name,
    })
    .from(articles)
    .innerJoin(sources, eq(articles.sourceId, sources.id))
    .where(and(gt(articles.publishedAt, new Date(now.getTime() - 7 * DAY_MS)), lte(articles.publishedAt, now)));
  return rows.map(({ imageUrl, ...row }) => ({ ...row, hasImage: imageUrl !== null }));
}

export function registerInsightsRoute(app: FastifyInstance, db: Database): void {
  let cache: { value: Insights; at: number } | null = null;
  app.get("/api/insights", async (_request, reply) => {
    if (!cache || Date.now() - cache.at > CACHE_MS) {
      const now = new Date();
      cache = { value: computeInsights(await loadRows(db, now), now), at: Date.now() };
    }
    reply.header("Cache-Control", "public, max-age=300");
    return cache.value;
  });
}
