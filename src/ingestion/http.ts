import { config } from "../config.js";
import { hostCooldown, politeFetch } from "./host-cooldown.js";

export type TextFetcher = (url: string) => Promise<string>;

/** For feeds: always asks the server, and records its answer for the requests that wait (host-cooldown.ts). */
export const fetchText: TextFetcher = (url) =>
  readText(url, async (address, init) => {
    const response = await fetch(address, init);
    hostCooldown.record(address, response);
    return response;
  });

/** For pages Laurin can do without (article pages, home pages): skipped while the host is paused after a 429. */
export const fetchOptionalText: TextFetcher = (url) => readText(url, politeFetch);

async function readText(url: string, request: (url: string, init: RequestInit) => Promise<Response>): Promise<string> {
  const response = await request(url, {
    headers: {
      "User-Agent": config.userAgent,
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(config.fetchTimeoutMs),
  }).catch((error: unknown) => {
    throw new Error(`Network error for ${url}: ${describeNetworkError(error)}`);
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText} for ${url}`);
  }
  return response.text();
}

// Node's fetch reports "fetch failed" and hides the useful part (DNS, TLS, timeout) in `cause`
function describeNetworkError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);

  const cause = error.cause as { code?: string; message?: string } | undefined;
  return cause?.code ?? cause?.message ?? error.message;
}
