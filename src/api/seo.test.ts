import { describe, expect, it } from "vitest";
import Parser from "rss-parser";
import type { ArticleListItem } from "./articles-query.js";
import { escapeXml, feedTitle, renderRss } from "./rss.js";
import { absoluteHead, placePageHtml, sitemapXml } from "./seo.js";

/** The parts of index.html's <head> that the server rewrites, as they are written in the file. */
const HEAD = `<!doctype html><html><head>
  <title>Laurin</title>
  <meta name="description" content="Home">
  <meta property="og:title" content="Laurin">
  <meta property="og:description" content="Home">
  <meta property="og:image" content="/og.png">
  <script type="application/ld+json">
    {"@context": "https://schema.org", "@type": "WebSite", "name": "Laurin", "url": "/",
     "potentialAction": {"@type": "SearchAction", "target": "/?q={search_term_string}", "query-input": "required name=search_term_string"}}
  </script>
</head><body></body></html>`;

const ORIGIN = "https://laurin.example";

describe("absoluteHead", () => {
  it("puts the origin in front of the share image and the search action", () => {
    const html = absoluteHead(HEAD, ORIGIN);
    expect(html).toContain(`<meta property="og:image" content="${ORIGIN}/og.png">`);
    expect(html).toContain(`"url": "${ORIGIN}/"`);
    expect(html).toContain(`"target": "${ORIGIN}/?q={search_term_string}"`);
  });

  it("adds one canonical link, and none when the page already has it", () => {
    const once = absoluteHead(HEAD, ORIGIN);
    expect(once.match(/rel="canonical"/g)).toHaveLength(1);
    expect(once).toContain(`<link rel="canonical" href="${ORIGIN}/">`);
    expect(absoluteHead(once, ORIGIN).match(/rel="canonical"/g)).toHaveLength(1);
  });
});

describe("absoluteHead on a static page", () => {
  it("uses the page's own path as canonical", () => {
    const html = absoluteHead(HEAD, ORIGIN, "/come-funziona.html");
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/come-funziona.html">`);
    expect(html).toContain(`content="${ORIGIN}/og.png"`);
  });
});

describe("placePageHtml", () => {
  const html = placePageHtml(HEAD, { slug: "ortisei", name: { it: "Ortisei", de: "St. Ulrich in Gröden", lld: "Urtijëi" }, isDistrict: false }, ORIGIN);

  it("names the place in both languages in the title", () => {
    expect(html).toContain("<title>Notizie da Ortisei oggi · St. Ulrich in Gröden Nachrichten · Laurin</title>");
  });

  it("lists every name a reader may search for, Ladin included", () => {
    expect(html).toMatch(/<meta name="description" content="[^"]*Ortisei \/ St\. Ulrich in Gröden \/ Urtijëi/);
  });

  it("points canonical and RSS at the place, with absolute addresses", () => {
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/luogo/ortisei">`);
    expect(html).toContain('href="/rss.xml?luogo=ortisei"');
    expect(html).toContain(`content="${ORIGIN}/og.png"`);
  });
});

describe("sitemapXml", () => {
  it("lists home, static pages and the given places", () => {
    const xml = sitemapXml(ORIGIN, ["merano", "val-pusteria"]);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(xml.match(/<url>/g)).toHaveLength(locs.length);
    expect(locs).toContain(`${ORIGIN}/`);
    expect(locs).toContain(`${ORIGIN}/per-le-testate.html`);
    expect(locs).toContain(`${ORIGIN}/luogo/val-pusteria`);
  });
});

describe("RSS", () => {
  const article: ArticleListItem = {
    id: 1,
    title: 'Bolzano & Merano: "neve" <oggi>',
    summary: "Un estratto\u0007 con un carattere di controllo",
    url: "https://example.org/a?x=1&y=2",
    imageUrl: null,
    language: "it",
    category: "cronaca",
    local: true,
    places: ["bolzano", "merano"],
    contentType: "article",
    publishedAt: new Date("2026-12-19T10:00:00Z"),
    publishedAtEstimated: false,
    source: { slug: "alto-adige", name: "Alto Adige", type: "newspaper", logoUrl: null },
  };

  it("escapes markup and drops characters XML cannot carry", () => {
    expect(escapeXml('a & b < c > "d"')).toBe("a &amp; b &lt; c &gt; &quot;d&quot;");
    expect(escapeXml("bell\u0007")).toBe("bell");
  });

  it("titles the feed after its filters", () => {
    expect(feedTitle({ luogo: "merano", q: " Brennero " })).toBe("Laurin · Merano / Meran · «Brennero»");
    expect(feedTitle({})).toContain("Le notizie dell'Alto Adige");
  });

  it("renders a feed that a real reader parses, items linking to the source", async () => {
    // rss-parser is what Laurin itself uses to read the newsrooms' feeds
    const xml = renderRss([article], { luogo: "merano" }, ORIGIN, `${ORIGIN}/rss.xml?luogo=merano`);
    const feed = await new Parser().parseString(xml);
    expect(feed.title).toBe("Laurin · Merano / Meran");
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0]!.title).toBe('Bolzano & Merano: "neve" <oggi>');
    expect(feed.items[0]!.link).toBe("https://example.org/a?x=1&y=2");
  });
});
