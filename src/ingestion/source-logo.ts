import * as cheerio from "cheerio";
import { config } from "../config.js";
import { fetchText } from "./http.js";
import { resolveUrl } from "./text.js";

interface IconLink {
  url: string;
  score: number;
}

/** Icon candidates from the home page, best first: big touch icons, then sized or SVG icons, then /favicon.ico. */
export function extractLogoCandidates(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const icons: IconLink[] = [];

  $("link[rel][href]").each((_, element) => {
    const rel = ($(element).attr("rel") ?? "").toLowerCase().split(/\s+/);
    const isTouchIcon = rel.some((value) => value.startsWith("apple-touch-icon"));
    if (!isTouchIcon && !rel.includes("icon")) return;

    const url = resolveUrl($(element).attr("href"), baseUrl);
    if (!url?.startsWith("http")) return;

    const size = Math.max(0, ...($(element).attr("sizes") ?? "").split(/\s+/).map((value) => Number.parseInt(value, 10) || 0));
    const isSvg = ($(element).attr("type") ?? "").includes("svg") || url.split("?")[0]!.endsWith(".svg");
    icons.push({ url, score: (isTouchIcon ? 1000 : 0) + (isSvg ? 500 : 0) + (size || 16) });
  });

  const ranked = icons.sort((a, b) => b.score - a.score).map((icon) => icon.url);
  const fallback = resolveUrl("/favicon.ico", baseUrl);
  return [...new Set(fallback ? [...ranked, fallback] : ranked)];
}

async function isReachableImage(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": config.userAgent },
      redirect: "follow",
      signal: AbortSignal.timeout(config.fetchTimeoutMs),
    });
    await response.body?.cancel();
    const type = response.headers.get("content-type") ?? "";
    return response.ok && (type.startsWith("image/") || type.includes("octet-stream"));
  } catch {
    return false;
  }
}

export async function findSourceLogo(baseUrl: string): Promise<string | null> {
  const html = await fetchText(baseUrl).catch(() => "");
  for (const candidate of extractLogoCandidates(html, baseUrl)) {
    if (await isReachableImage(candidate)) return candidate;
  }
  return null;
}
