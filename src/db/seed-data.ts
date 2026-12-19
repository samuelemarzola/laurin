import { SOUTH_TYROL_KEYWORDS } from "../ingestion/region-filter.js";
import type { ContentType, Language, SourceType } from "./schema.js";
import type { ScraperConfig } from "../ingestion/types.js";

export interface FeedSeed {
  url: string;
  language: Language;
  category?: string;
  contentType?: ContentType;
  ingestionMethod: "rss" | "scraping" | "kontent";
  scraperConfig?: ScraperConfig;
  includeKeywords?: readonly string[];
  /** Only feeds verified to work start active; the rest are candidates to check with `npm run feeds:check` */
  isActive: boolean;
}

export interface SourceSeed {
  slug: string;
  name: string;
  baseUrl: string;
  sourceType: SourceType;
  publisherGroup?: string;
  fetchIntervalMinutes: number;
  /** Fixed icon when the site's own favicon is unusable; otherwise the logo job finds one */
  logoUrl?: string;
  feeds: FeedSeed[];
}

const wordpressFeed = (baseUrl: string, language: Language, isActive = true): FeedSeed => ({
  url: new URL("/feed/", baseUrl).toString(),
  language,
  ingestionMethod: "rss",
  isActive,
});

/** The Province's Kontent.ai project, as loaded by news.provincia.bz.it; newest first, one language per feed. */
const PROVINCE_KONTENT_PROJECT = "c1c45d5a-c794-01a3-3c24-89f77bf8cab4";
const provinceNewsFeed = (language: Language): FeedSeed => ({
  url:
    `https://deliver.kontent.ai/${PROVINCE_KONTENT_PROJECT}/items?system.type=news&order=elements.date[desc]&limit=30` +
    `&elements=title,subtitle,url,date,main_image,news_categories&system.language=${language}&language=${language}`,
  language,
  ingestionMethod: "kontent",
  isActive: true,
});

export const sourceSeeds: SourceSeed[] = [
  {
    slug: "ansa-trentino-alto-adige",
    name: "ANSA Trentino-Alto Adige",
    baseUrl: "https://www.ansa.it/trentino/",
    sourceType: "agency",
    publisherGroup: "ANSA",
    fetchIntervalMinutes: 15,
    feeds: [
      {
        url: "https://www.ansa.it/trentino/notizie/trentino_rss.xml",
        language: "it",
        ingestionMethod: "rss",
        includeKeywords: SOUTH_TYROL_KEYWORDS,
        isActive: true,
      },
    ],
  },
  {
    slug: "suedtirol-news",
    name: "Südtirol News",
    baseUrl: "https://www.suedtirolnews.it/",
    sourceType: "portal",
    publisherGroup: "First Avenue",
    fetchIntervalMinutes: 15,
    feeds: [wordpressFeed("https://www.suedtirolnews.it/", "de")],
  },
  {
    slug: "bz-news-24",
    name: "BZ News 24",
    baseUrl: "https://www.bznews24.it/",
    sourceType: "portal",
    fetchIntervalMinutes: 15,
    feeds: [wordpressFeed("https://www.bznews24.it/", "it")],
  },
  {
    slug: "buongiorno-suedtirol",
    name: "BGS News – Buongiorno Südtirol",
    baseUrl: "https://www.buongiornosuedtirol.it/",
    sourceType: "portal",
    publisherGroup: "Praxis Verlag",
    fetchIntervalMinutes: 20,
    feeds: [wordpressFeed("https://www.buongiornosuedtirol.it/", "it")],
  },
  {
    slug: "unser-tirol-24",
    name: "UnserTirol24",
    baseUrl: "https://www.unsertirol24.com/",
    sourceType: "portal",
    publisherGroup: "Du bist Tirol",
    fetchIntervalMinutes: 20,
    feeds: [wordpressFeed("https://www.unsertirol24.com/", "de")],
  },
  {
    slug: "alto-adige",
    name: "Alto Adige",
    baseUrl: "https://www.altoadige.it/",
    sourceType: "newspaper",
    publisherGroup: "Athesia",
    fetchIntervalMinutes: 20,
    feeds: [
      { url: "https://www.altoadige.it/sitemaps/altoadige/rss", language: "it", ingestionMethod: "rss", isActive: true },
    ],
  },
  {
    slug: "l-adige",
    name: "l'Adige",
    baseUrl: "https://www.ladige.it/",
    sourceType: "newspaper",
    fetchIntervalMinutes: 30,
    feeds: [
      {
        // Trentino paper whose feed also carries press releases: keep only Alto Adige items
        url: "https://www.ladige.it/sitemaps/ladige/rss",
        language: "it",
        ingestionMethod: "rss",
        includeKeywords: SOUTH_TYROL_KEYWORDS,
        isActive: true,
      },
    ],
  },
  {
    slug: "provincia-bolzano",
    name: "Provincia autonoma di Bolzano",
    baseUrl: "https://news.provincia.bz.it/",
    sourceType: "institutional",
    publisherGroup: "Provincia autonoma di Bolzano",
    fetchIntervalMinutes: 60,
    feeds: [
      // The old RSS pages stopped working when the newsroom moved to a JavaScript site; kept off, for the record
      { url: "https://news.provincia.bz.it/it/news", language: "it", ingestionMethod: "rss", isActive: false },
      { url: "https://news.provinz.bz.it/de/news", language: "de", ingestionMethod: "rss", isActive: false },
      { url: "https://news.provinzia.bz.it/lld/news", language: "lld", ingestionMethod: "rss", isActive: false },
      // The same news now comes from the public Kontent.ai Delivery API the site itself reads
      provinceNewsFeed("it"),
      provinceNewsFeed("de"),
      provinceNewsFeed("lld"),
    ],
  },
  {
    slug: "salto",
    name: "SALTO",
    baseUrl: "https://salto.bz/",
    sourceType: "portal",
    fetchIntervalMinutes: 30,
    // One bilingual feed: each article's language is detected from its text
    feeds: [{ url: "https://salto.bz/rss.xml", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "radio-nbc",
    name: "Radio NBC",
    baseUrl: "https://www.radionbc.it/",
    sourceType: "radio",
    fetchIntervalMinutes: 30,
    feeds: [wordpressFeed("https://www.radionbc.it/", "it")],
  },
  {
    slug: "stol",
    name: "STOL",
    baseUrl: "https://www.stol.it/",
    sourceType: "portal",
    publisherGroup: "Athesia",
    fetchIntervalMinutes: 15,
    feeds: [{ url: "https://www.stol.it/rss", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  { slug: "dolomiten", name: "Dolomiten", baseUrl: "https://www.dolomiten.it/", sourceType: "newspaper", publisherGroup: "Athesia", fetchIntervalMinutes: 30, feeds: [] },
  {
    slug: "tageszeitung",
    name: "Die Neue Südtiroler Tageszeitung",
    baseUrl: "https://www.tageszeitung.it/",
    sourceType: "newspaper",
    fetchIntervalMinutes: 20,
    // The site-wide /feed/ stopped updating; the news category feed is current
    feeds: [{ url: "https://www.tageszeitung.it/kat/news/feed/", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "corriere-alto-adige",
    name: "Corriere dell'Alto Adige",
    baseUrl: "https://corrieredellaltoadige.corriere.it/",
    sourceType: "newspaper",
    publisherGroup: "RCS MediaGroup",
    fetchIntervalMinutes: 30,
    feeds: [
      {
        // No RSS: home page teasers, own edition only (the page also links Trentino and Veneto)
        url: "https://corrieredellaltoadige.corriere.it/",
        language: "it",
        ingestionMethod: "scraping",
        scraperConfig: {
          itemSelector: 'h4.title-art-hp:has(a[href*="corrieredellaltoadige.corriere.it/notizie/"])',
          titleSelector: "a",
          linkSelector: "a",
        },
        isActive: true,
      },
    ],
  },
  {
    slug: "il-t-quotidiano",
    name: "il T Quotidiano",
    baseUrl: "https://www.iltquotidiano.it/",
    sourceType: "newspaper",
    fetchIntervalMinutes: 30,
    feeds: [
      {
        // WordPress with feeds and REST API switched off: home page teasers, Alto Adige items only
        url: "https://www.iltquotidiano.it/",
        language: "it",
        ingestionMethod: "scraping",
        scraperConfig: {
          itemSelector: 'div:has(> a[href*="/articoli/"] > h2)',
          titleSelector: 'a[href*="/articoli/"] > h2',
          linkSelector: 'a[href*="/articoli/"]:has(> h2)',
          imageSelector: "img",
        },
        includeKeywords: SOUTH_TYROL_KEYWORDS,
        isActive: true,
      },
    ],
  },
  {
    slug: "la-usc-di-ladins",
    name: "La Usc di Ladins",
    baseUrl: "https://www.lausc.it/",
    sourceType: "newspaper",
    publisherGroup: "Union Generela di Ladins",
    fetchIntervalMinutes: 120,
    feeds: [{ url: "https://www.lausc.it/?format=feed&type=rss", language: "lld", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "vinschgerwind",
    name: "Vinschgerwind",
    baseUrl: "https://www.vinschgerwind.it/",
    sourceType: "newspaper",
    fetchIntervalMinutes: 120,
    feeds: [{ url: "https://www.vinschgerwind.it/index.php?format=feed&type=rss", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "swz",
    name: "SWZ – Südtiroler Wirtschaftszeitung",
    baseUrl: "https://www.swz.it/",
    sourceType: "newspaper",
    fetchIntervalMinutes: 60,
    feeds: [wordpressFeed("https://www.swz.it/", "de")],
  },
  {
    slug: "la-voce-di-bolzano",
    name: "La Voce di Bolzano",
    baseUrl: "https://www.lavocedibolzano.it/",
    sourceType: "portal",
    fetchIntervalMinutes: 20,
    feeds: [wordpressFeed("https://www.lavocedibolzano.it/", "it")],
  },
  {
    slug: "alto-adige-innovazione",
    name: "Alto Adige Innovazione",
    baseUrl: "https://www.altoadigeinnovazione.it/",
    sourceType: "portal",
    fetchIntervalMinutes: 60,
    feeds: [wordpressFeed("https://www.altoadigeinnovazione.it/", "it")],
  },
  {
    slug: "il-dolomiti",
    name: "il Dolomiti",
    baseUrl: "https://www.ildolomiti.it/",
    sourceType: "portal",
    fetchIntervalMinutes: 20,
    feeds: [
      {
        url: "https://www.ildolomiti.it/rss.xml",
        language: "it",
        ingestionMethod: "rss",
        includeKeywords: SOUTH_TYROL_KEYWORDS,
        isActive: true,
      },
    ],
  },
  {
    slug: "tgr-alto-adige",
    name: "TGR Alto Adige",
    baseUrl: "https://www.rainews.it/tgr/bolzano/",
    sourceType: "tv",
    publisherGroup: "RAI",
    fetchIntervalMinutes: 30,
    feeds: [{ url: "https://www.rainews.it/tgr/bolzano/rss/tutti", language: "it", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "rai-suedtirol",
    name: "Rai Südtirol / Ladinia",
    baseUrl: "https://raisudtirol.rai.it/",
    sourceType: "tv",
    publisherGroup: "RAI",
    fetchIntervalMinutes: 30,
    // The German-language TGR (Tagesschau) is Rai Südtirol's news desk; raisudtirol.rai.it only lists promos
    feeds: [{ url: "https://www.rainews.it/tgr/tagesschau/rss/tutti", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "alto-adige-tv",
    name: "Alto Adige TV",
    baseUrl: "https://www.altoadigetv.it/",
    sourceType: "tv",
    fetchIntervalMinutes: 30,
    // Its favicon.ico is fully transparent: the "TV" mark cropped from the station's own logo
    logoUrl: "/logos/alto-adige-tv.png",
    feeds: [
      {
        // Its declared RSS (/rss/news/newsBZ.xml) answers 404: home page headlines instead
        url: "https://www.altoadigetv.it/",
        language: "it",
        ingestionMethod: "scraping",
        // Article pages declare no og:image, so the teaser's own picture is taken from the listing
        scraperConfig: {
          itemSelector: 'div[class*="post-style"]:has(h3 a[href*="news"])',
          titleSelector: "h3 a",
          linkSelector: "h3 a",
          imageSelector: "img",
        },
        isActive: true,
      },
    ],
  },
  {
    slug: "tv33",
    name: "TV33",
    baseUrl: "https://www.tv33.it/",
    sourceType: "tv",
    fetchIntervalMinutes: 30,
    feeds: [
      {
        // RSS and REST API are blocked by the site's security plugin: news listing page instead
        url: "https://www.tv33.it/news",
        language: "it",
        ingestionMethod: "scraping",
        scraperConfig: { itemSelector: ".text-items:has(.title a)", titleSelector: ".title a", linkSelector: ".title a" },
        isActive: true,
      },
    ],
  },
  { slug: "rttr", name: "RTTR", baseUrl: "https://www.radioetv.it/", sourceType: "tv", fetchIntervalMinutes: 30, feeds: [] },
  {
    slug: "altoadigemobilita",
    name: "altoadigemobilità / südtirolmobil",
    baseUrl: "https://www.suedtirolmobil.info/",
    sourceType: "service",
    publisherGroup: "Provincia autonoma di Bolzano",
    fetchIntervalMinutes: 15,
    feeds: [],
  },
  {
    slug: "barfuss",
    name: "barfuss",
    baseUrl: "https://www.barfuss.it/",
    sourceType: "portal",
    fetchIntervalMinutes: 60,
    // Südtirol's online magazine for a younger readership, listed in the Province's media directory
    feeds: [{ url: "https://www.barfuss.it/feed", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "sportnews-bz",
    name: "SportNews.bz",
    baseUrl: "https://www.sportnews.bz/",
    sourceType: "portal",
    publisherGroup: "Athesia",
    fetchIntervalMinutes: 30,
    feeds: [{ url: "https://www.sportnews.bz/feed", language: "de", ingestionMethod: "rss", isActive: true }],
  },
  {
    slug: "franzmagazine",
    name: "franzmagazine",
    baseUrl: "https://www.franzmagazine.com/",
    sourceType: "portal",
    fetchIntervalMinutes: 120,
    // Culture in Italian and German (some English). Off for now: on 2026-12-06 its HTTPS certificate did not
    // match the hostname (ERR_TLS_CERT_ALTNAME_INVALID); switch on once `npm run feeds:check` reads it
    feeds: [wordpressFeed("https://www.franzmagazine.com/", "it", false)],
  },
  {
    slug: "der-erker",
    name: "Der Erker",
    baseUrl: "https://www.dererker.it/",
    sourceType: "newspaper",
    fetchIntervalMinutes: 60,
    feeds: [
      {
        // The southern Wipptal's monthly (Sterzing and around) posts daily news online but offers no feed
        url: "https://www.dererker.it/de/news.html",
        language: "de",
        ingestionMethod: "scraping",
        scraperConfig: {
          itemSelector: "li.item:has(a.name)",
          titleSelector: "a.name",
          linkSelector: "a.name",
          summarySelector: ".description",
          imageSelector: "a.image img",
          dateSelector: ".date",
        },
        isActive: true,
      },
    ],
  },
  {
    slug: "l-adigetto",
    name: "L'Adigetto.it",
    baseUrl: "https://www.ladigetto.it/",
    sourceType: "portal",
    fetchIntervalMinutes: 60,
    feeds: [
      {
        // A Trentino portal with its own Alto Adige section; only that section is read. No feed and no dates:
        // the processor dates each story when it first sees it
        url: "https://www.ladigetto.it/categorie/alto-adige",
        language: "it",
        ingestionMethod: "scraping",
        scraperConfig: {
          itemSelector: ".short:has(h1 a)",
          titleSelector: "h1 a",
          linkSelector: "h1 a",
          summarySelector: ".summary",
          imageSelector: "img.articleimage",
        },
        isActive: true,
      },
    ],
  },
];
