import { config } from "../config.js";

export type TextFetcher = (url: string) => Promise<string>;

export const fetchText: TextFetcher = async (url) => {
  const response = await fetch(url, {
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
};

// Node's fetch reports "fetch failed" and hides the useful part (DNS, TLS, timeout) in `cause`
function describeNetworkError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);

  const cause = error.cause as { code?: string; message?: string } | undefined;
  return cause?.code ?? cause?.message ?? error.message;
}
