import { config } from "../config.js";
import { attributeOf, findAll, parseHtml } from "./html.js";
import { politeFetch } from "./host-cooldown.js";
import { fetchOptionalText } from "./http.js";
import { resolveUrl } from "./text.js";

interface IconLink {
  url: string;
  score: number;
}

/** Icon candidates from the home page, best first: big touch icons, then sized or SVG icons, then /favicon.ico. */
export function extractLogoCandidates(html: string, baseUrl: string): string[] {
  const icons: IconLink[] = [];

  for (const link of findAll(parseHtml(html), "link[rel][href]")) {
    const rel = (attributeOf(link, "rel") ?? "").toLowerCase().split(/\s+/);
    const isTouchIcon = rel.some((value) => value.startsWith("apple-touch-icon"));
    if (!isTouchIcon && !rel.includes("icon")) continue;

    const url = resolveUrl(attributeOf(link, "href"), baseUrl);
    if (!url?.startsWith("http")) continue;

    const size = Math.max(0, ...(attributeOf(link, "sizes") ?? "").split(/\s+/).map((value) => Number.parseInt(value, 10) || 0));
    const isSvg = (attributeOf(link, "type") ?? "").includes("svg") || url.split("?")[0]!.endsWith(".svg");
    icons.push({ url, score: (isTouchIcon ? 1000 : 0) + (isSvg ? 500 : 0) + (size || 16) });
  }

  const ranked = icons.sort((a, b) => b.score - a.score).map((icon) => icon.url);
  const fallback = resolveUrl("/favicon.ico", baseUrl);
  return [...new Set(fallback ? [...ranked, fallback] : ranked)];
}

async function isReachableImage(url: string): Promise<boolean> {
  try {
    const response = await politeFetch(url, {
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
  const html = await fetchOptionalText(baseUrl).catch(() => "");
  for (const candidate of extractLogoCandidates(html, baseUrl)) {
    if (await isReachableImage(candidate)) return candidate;
  }
  return null;
}
