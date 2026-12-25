/**
 * What search engines and feed readers need to find Laurin:
 *
 * - /: the home page, with the addresses in its <head> made absolute (see absoluteHead).
 * - the static pages in STATIC_PAGES: the same absolute <head>, each with its own canonical link.
 * - /luogo/<slug>: one page per municipality and district ("Notizie da Brunico", "Nachrichten aus
 *   Bruneck"). It is the home page with its own title, description, canonical link and RSS link in the
 *   <head>; the script reads the place from the path and filters the stream. People search for their
 *   town, and no outlet has a page that gathers every newsroom's stories about it.
 * - /sitemap.xml: the pages worth indexing, place pages included when they have stories this week.
 * - /robots.txt: everything but the API may be crawled.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gt, sql } from "drizzle-orm";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { config } from "../config.js";
import type { Database } from "../db/client.js";
import { articles } from "../db/schema.js";
import { DISTRICTS, MUNICIPALITIES, type LocalizedName } from "../places/gazetteer.js";
import { escapeXml } from "./rss.js";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const WEEK_MS = 7 * 24 * 60 * 60_000;

/** Static pages listed in the sitemap, besides the home page and the place pages. */
const STATIC_PAGES = ["/redazioni.html", "/come-funziona.html", "/per-le-testate.html"];

/** The site's public origin: SITE_URL when set, otherwise what the request says. */
export function publicOrigin(request: FastifyRequest): string {
  return config.siteUrl || `${request.protocol}://${request.host}`;
}

interface PlacePage {
  slug: string;
  name: LocalizedName;
  isDistrict: boolean;
}

function findPlacePage(slug: string): PlacePage | undefined {
  const district = DISTRICTS.find((entry) => entry.slug === slug);
  if (district) return { slug, name: district.name, isDistrict: true };
  const municipality = MUNICIPALITIES.find((entry) => entry.slug === slug);
  return municipality ? { slug, name: municipality.name, isDistrict: false } : undefined;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** "Merano / Meran", "Ortisei / St. Ulrich in Gröden / Urtijëi": every name a reader may search for. */
function allNames(name: LocalizedName): string {
  return [...new Set([name.it, name.de, name.lld].filter(Boolean))].join(" / ");
}

/**
 * index.html is written with root-relative addresses (/og.png, /?q=) so it works on any host. Share
 * previews (Facebook, LinkedIn, WhatsApp) and Google's sitelinks search box only accept absolute ones:
 * this puts the public origin in front of them, and adds the canonical link when the page has none.
 */
export function absoluteHead(html: string, origin: string, canonicalPath = "/"): string {
  const withOrigin = html
    .replace(/(<meta property="og:image" content=")\//, `$1${origin}/`)
    .replace(/"url": "\/"/, `"url": "${origin}/"`)
    .replace(/"target": "\/\?q=/, `"target": "${origin}/?q=`);
  if (withOrigin.includes('rel="canonical"')) return withOrigin;
  const canonical = escapeHtml(origin + canonicalPath);
  return withOrigin.replace("</head>", `  <link rel="canonical" href="${canonical}">\n  <meta property="og:url" content="${canonical}">\n</head>`);
}

async function readHomeTemplate(): Promise<string> {
  // Read on each request: the file is small, cached by the OS, and edits show up without a restart
  return readFile(path.join(PUBLIC_DIR, "index.html"), "utf8");
}

/** The home page's <head>, rewritten for one place. Only head tags change: the body is the same page. */
export function placePageHtml(template: string, place: PlacePage, origin: string): string {
  const names = allNames(place.name);
  const area = place.isDistrict ? `${place.name.it} e dintorni` : place.name.it;
  const title = `Notizie da ${place.name.it} oggi · ${place.name.de} Nachrichten · Laurin`;
  const description = `Cosa succede a ${area}: le notizie di oggi da tutte le redazioni dell'Alto Adige, in italiano, tedesco e ladino. Ogni titolo porta all'articolo sul sito di chi l'ha scritto. ${names}.`;
  const canonical = `${origin}/luogo/${place.slug}`;
  const extraHead = [
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(`Laurin · ${names}`)}" href="/rss.xml?luogo=${place.slug}">`,
  ].join("\n  ");

  const placeHead = template
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escapeHtml(description)}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escapeHtml(`Notizie da ${names} · Laurin`)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escapeHtml(description)}">`)
    .replace("</head>", `  ${extraHead}\n</head>`);
  return absoluteHead(placeHead, origin);
}

/** Place slugs with at least one story in the stored week: an empty town page is not worth indexing. */
async function placesWithStories(db: Database): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({ tag: sql<string>`unnest(${articles.places})` })
    .from(articles)
    .where(gt(articles.publishedAt, new Date(Date.now() - WEEK_MS)));
  return new Set(rows.map((row) => row.tag));
}

export function sitemapXml(origin: string, placeSlugs: readonly string[]): string {
  const urls = ["/", ...STATIC_PAGES, ...placeSlugs.map((slug) => `/luogo/${slug}`)];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `<url><loc>${escapeXml(origin + url)}</loc><changefreq>${url === "/" || url.startsWith("/luogo/") ? "hourly" : "monthly"}</changefreq></url>`),
    "</urlset>",
  ].join("\n");
}

export function registerSeoRoutes(app: FastifyInstance, db: Database): void {
  app.get("/", async (request, reply) => {
    reply.header("Cache-Control", "no-cache");
    return reply.type("text/html; charset=utf-8").send(absoluteHead(await readHomeTemplate(), publicOrigin(request)));
  });

  // The static pages people share (newsrooms, how it works, for newsrooms) get the same treatment as the
  // home page: an absolute og:image, so link previews show the picture, and a canonical link of their own.
  for (const page of STATIC_PAGES) {
    app.get(page, async (request, reply) => {
      const html = await readFile(path.join(PUBLIC_DIR, page), "utf8");
      reply.header("Cache-Control", "no-cache");
      return reply.type("text/html; charset=utf-8").send(absoluteHead(html, publicOrigin(request), page));
    });
  }

  app.get<{ Params: { slug: string } }>("/luogo/:slug", async (request, reply) => {
    const place = findPlacePage(request.params.slug);
    if (!place) return reply.code(404).type("text/html; charset=utf-8").sendFile("404.html");
    const template = await readHomeTemplate();
    reply.header("Cache-Control", "public, max-age=300");
    return reply.type("text/html; charset=utf-8").send(placePageHtml(template, place, publicOrigin(request)));
  });

  app.get("/sitemap.xml", async (request, reply) => {
    const withStories = await placesWithStories(db);
    const slugs = [...DISTRICTS, ...MUNICIPALITIES].map((entry) => entry.slug).filter((slug, index, all) => all.indexOf(slug) === index && withStories.has(slug));
    reply.header("Cache-Control", "public, max-age=3600");
    return reply.type("application/xml; charset=utf-8").send(sitemapXml(publicOrigin(request), slugs));
  });

  app.get("/robots.txt", async (request, reply) => {
    reply.header("Cache-Control", "public, max-age=86400");
    return reply.type("text/plain; charset=utf-8").send(`User-agent: *\nDisallow: /api/\nAllow: /\n\nSitemap: ${publicOrigin(request)}/sitemap.xml\n`);
  });
}
