import { describe, expect, it } from "vitest";
import { computeContentHash, normalizeTitle } from "./deduplication.js";
import { createKeywordMatcher, SOUTH_TYROL_KEYWORDS } from "./region-filter.js";
import { parseRss } from "./rss-ingestor.js";
import { parseHtmlListing } from "./scraping-ingestor.js";
import { cleanSummary, parseDate } from "./text.js";
import { detectLanguage, resolveLanguage } from "./language.js";
import { completeTitle, extractPageImage, extractPageTitle, extractPublishedAt } from "./page-image.js";
import { extractLogoCandidates } from "./source-logo.js";
import { upgradeImageUrl } from "./image-url.js";
import { isPublicHttpUrl, snapWidth } from "../api/image-proxy.js";

const WORDPRESS_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Südtirol News</title>
    <link>https://www.suedtirolnews.it</link>
    <item>
      <title>Neuer Radweg in &lt;b&gt;Meran&lt;/b&gt; eröffnet</title>
      <link>https://www.suedtirolnews.it/chronik/neuer-radweg</link>
      <pubDate>Fri, 27 Nov 2026 08:30:00 +0100</pubDate>
      <description><![CDATA[<p>Der neue Radweg verbindet   die Altstadt mit dem Bahnhof.</p>]]></description>
      <content:encoded><![CDATA[<p><img src="/wp-content/uploads/radweg.jpg" /> Text</p>]]></content:encoded>
    </item>
    <item>
      <title>Ohne Link</title>
    </item>
    <item>
      <title>Mit Media</title>
      <link>https://www.suedtirolnews.it/b</link>
      <media:content url="https://cdn.example.it/b.jpg" medium="image" />
    </item>
  </channel>
</rss>`;

describe("parseRss", () => {
  it("extracts clean items and skips entries without link", async () => {
    const items = await parseRss(WORDPRESS_RSS, "https://www.suedtirolnews.it/feed/");

    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      title: "Neuer Radweg in Meran eröffnet",
      url: "https://www.suedtirolnews.it/chronik/neuer-radweg",
      summary: "Der neue Radweg verbindet die Altstadt mit dem Bahnhof.",
      imageUrl: "https://www.suedtirolnews.it/wp-content/uploads/radweg.jpg",
      publishedAt: new Date("2026-11-27T07:30:00.000Z"),
    });
    expect(items[1]?.imageUrl).toBe("https://cdn.example.it/b.jpg");
    expect(items[1]?.publishedAt).toBeNull();
  });
});

describe("parseHtmlListing", () => {
  const html = `
    <div class="news">
      <article class="teaser">
        <a href="/news/1"><h2>Schnee bis ins Tal</h2></a>
        <p class="lead">Gelbe Warnstufe für Bozen.</p>
        <img data-src="/img/1.jpg">
        <time datetime="2026-11-26T10:00:00Z">26.11.</time>
      </article>
      <article class="teaser"><a href="/news/1"><h2>Duplikat</h2></a></article>
      <article class="teaser"><h2>Kein Link</h2></article>
    </div>`;

  it("maps items through the selector config and drops duplicates", () => {
    const items = parseHtmlListing(html, "https://example.it/de/news", {
      itemSelector: "article.teaser",
      titleSelector: "h2",
      linkSelector: "a",
      summarySelector: ".lead",
      imageSelector: "img",
      dateSelector: "time",
      dateAttribute: "datetime",
    });

    expect(items).toEqual([
      {
        title: "Schnee bis ins Tal",
        url: "https://example.it/news/1",
        summary: "Gelbe Warnstufe für Bozen.",
        imageUrl: "https://example.it/img/1.jpg",
        publishedAt: new Date("2026-11-26T10:00:00Z"),
      },
    ]);
  });
});

describe("deduplication", () => {
  it("treats titles differing only in case, accents and punctuation as equal", () => {
    expect(normalizeTitle("  Bolzano: è NEVE!  ")).toBe("bolzano e neve");
    expect(computeContentHash("Südtirol – Neuer Radweg")).toBe(computeContentHash("sudtirol neuer radweg"));
  });
});

describe("region filter", () => {
  const isSouthTyrol = createKeywordMatcher(SOUTH_TYROL_KEYWORDS);

  it("keeps items mentioning South Tyrolean places in either language", () => {
    expect(isSouthTyrol("Incidente sulla A22 vicino a Bressanone")).toBe(true);
    expect(isSouthTyrol("Unfall in Brixen")).toBe(true);
    expect(isSouthTyrol("Nuovo ospedale a Rovereto")).toBe(false);
  });

  it("matches whole words only", () => {
    expect(isSouthTyrol("Il malessere dei commercianti di Trento")).toBe(false);
  });

  it("accepts everything when no keywords are configured", () => {
    expect(createKeywordMatcher([])("qualsiasi cosa")).toBe(true);
  });
});

describe("cleanSummary", () => {
  it("truncates long excerpts on a word boundary", () => {
    const summary = cleanSummary("parola ".repeat(100));
    expect(summary!.length).toBeLessThanOrEqual(280);
    expect(summary!.endsWith("parola…")).toBe(true);
  });
});

describe("language detection", () => {
  it("tells Italian from German by function words", () => {
    expect(detectLanguage("Arco, lavori al ponte sulla Sarca: le chiusure notturne sono state rinviate")).toBe("it");
    expect(detectLanguage("Erster Weltcupsieg für den Kombinierer aus der Steiermark")).toBe("de");
  });

  it("returns null when the text is too short to tell", () => {
    expect(detectLanguage("Bolzano Bozen")).toBeNull();
  });

  it("keeps the feed language when unsure and never relabels Ladin", () => {
    expect(resolveLanguage("de", "Meran 2026")).toBe("de");
    expect(resolveLanguage("de", "Il sindaco e la giunta della città")).toBe("it");
    expect(resolveLanguage("lld", "Il sindaco e la giunta della città")).toBe("lld");
  });
});

describe("extractPageImage", () => {
  it("prefers og:image and resolves relative URLs", () => {
    const html = `<html><head>
      <meta name="twitter:image" content="https://cdn.example.it/tw.jpg">
      <meta property="og:image" content="/img/share.jpg">
    </head><body><img src="/body.jpg"></body></html>`;
    expect(extractPageImage(html, "https://news.example.it/a/1")).toBe("https://news.example.it/img/share.jpg");
  });

  it("returns null when the head declares no image", () => {
    expect(extractPageImage("<html><head><title>x</title></head></html>", "https://news.example.it/")).toBeNull();
  });
});

describe("extractLogoCandidates", () => {
  it("ranks touch icons and big icons first, with /favicon.ico last", () => {
    const html = `<head>
      <link rel="icon" href="/favicon-32.png" sizes="32x32">
      <link rel="apple-touch-icon" href="/touch.png" sizes="180x180">
      <link rel="icon" href="/favicon-192.png" sizes="192x192">
      <link rel="stylesheet" href="/style.css">
    </head>`;
    expect(extractLogoCandidates(html, "https://www.example.it/")).toEqual([
      "https://www.example.it/touch.png",
      "https://www.example.it/favicon-192.png",
      "https://www.example.it/favicon-32.png",
      "https://www.example.it/favicon.ico",
    ]);
  });
});

describe("extractPublishedAt", () => {
  const now = new Date("2026-11-28T12:00:00Z");

  it("reads article:published_time, meta date or JSON-LD", () => {
    expect(extractPublishedAt('<meta property="article:published_time" content="2026-11-28T06:30:42+01:00">', now)).toEqual(new Date("2026-11-28T05:30:42Z"));
    expect(extractPublishedAt('<meta name="date" content = "2026-11-24T16:30:54Z"/>', now)).toEqual(new Date("2026-11-24T16:30:54Z"));
    expect(extractPublishedAt('<script type="application/ld+json">{"datePublished":"2026-11-28T08:34:27+00:00"}</script>', now)).toEqual(new Date("2026-11-28T08:34:27Z"));
  });

  it("ignores future dates and pages without one", () => {
    expect(extractPublishedAt('<meta name="date" content="2028-07-01T01:05:00Z">', now)).toBeNull();
    expect(extractPublishedAt("<p>niente</p>", now)).toBeNull();
  });
});

describe("truncated listing titles", () => {
  const page = "<title>Kompatscher a Forum ONU: l’Alto Adige lo dimostra, soluzioni possibili - News AltoAdige TV</title>";

  it("takes the page title without the site name", () => {
    expect(extractPageTitle(page)).toBe("Kompatscher a Forum ONU: l’Alto Adige lo dimostra, soluzioni possibili");
  });

  it("completes a cut headline only when the page title starts the same way", () => {
    const full = extractPageTitle(page);
    expect(completeTitle("Kompatscher a Forum ONU: l'Alto Adige lo... LEGGI", full)).toBe(full);
    expect(completeTitle("Tutt'altra notizia... LEGGI", full)).toBe("Tutt'altra notizia... LEGGI");
    expect(completeTitle("Titolo intero", full)).toBe("Titolo intero");
  });
});

describe("image proxy guards", () => {
  it("only fetches public http(s) hosts", () => {
    expect(isPublicHttpUrl("https://media.unsertirol24.com/a.webp")).toBe(true);
    for (const url of ["http://localhost:3000/x.png", "http://127.0.0.1/x", "http://10.0.0.5/x", "http://192.168.1.1/x",
      "http://172.20.0.2/x", "http://169.254.169.254/latest", "http://[::1]/x", "file:///etc/passwd", "http://db.internal/x"]) {
      expect(isPublicHttpUrl(url)).toBe(false);
    }
  });

  it("snaps requested widths up to the allowed set", () => {
    expect(snapWidth(300)).toBe(320);
    expect(snapWidth(641)).toBe(960);
    expect(snapWidth(5000)).toBe(1920);
  });
});

describe("upgradeImageUrl", () => {
  it("asks for the full-size photo instead of the feed thumbnail", () => {
    expect(upgradeImageUrl("https://radionbc.it/wp-content/uploads/2026/11/foto-300x200.jpg")).toBe("https://radionbc.it/wp-content/uploads/2026/11/foto.jpg");
    expect(upgradeImageUrl("https://images.altoadige.it/view/acePublic/alias/x/0/a.jpg?w=384")).toBe("https://images.altoadige.it/view/acePublic/alias/x/0/a.jpg?w=1280");
  });

  it("drops icons but keeps photos whose path mentions a social network", () => {
    expect(upgradeImageUrl("https://example.it/wp-content/themes/x/images/social/facebook.png")).toBeNull();
    expect(upgradeImageUrl("https://salto.bz/sites/default/files/styles/facebook/public/2026-11/a.jpeg")).toBe("https://salto.bz/sites/default/files/styles/facebook/public/2026-11/a.jpeg");
  });

  it("keeps photos that arrived by WhatsApp, not its icon", () => {
    const names = ["1798545706254_WhatsApp_Image__at_...jpeg", "whatsapp-image-2026-12-29-at-1346201.jpeg", "WhatsApp%20Bild%202026.jpg", "Immagine-WhatsApp-2026.jpg"];
    for (const name of names) expect(upgradeImageUrl(`https://example.it/img/${name}`)).toBe(`https://example.it/img/${name}`);
    expect(upgradeImageUrl("https://example.it/img/whatsapp.png")).toBeNull();
    expect(upgradeImageUrl("https://example.it/img/whatsapp-icon.png")).toBeNull();
  });

  it("leaves names that only look like a size alone outside WordPress uploads", () => {
    expect(upgradeImageUrl("https://cdn.example.it/img/photo-612x612.jpg")).toBe("https://cdn.example.it/img/photo-612x612.jpg");
  });
});

describe("parseDate", () => {
  it("reads day-first dates as the day, not as a month (06.12 is 6 December)", () => {
    expect(parseDate("06.12.2026")?.toISOString()).toBe("2026-12-06T11:00:00.000Z");
    expect(parseDate("6/12/2026")?.toISOString()).toBe("2026-12-06T11:00:00.000Z");
  });

  it("rejects impossible day-first dates and still reads ISO and RSS dates", () => {
    expect(parseDate("31.02.2026")).toBeNull();
    expect(parseDate("2026-12-06T07:30:00Z")?.toISOString()).toBe("2026-12-06T07:30:00.000Z");
    expect(parseDate("Sun, 06 Dec 2026 09:42:09 +0000")?.toISOString()).toBe("2026-12-06T09:42:09.000Z");
  });
});
