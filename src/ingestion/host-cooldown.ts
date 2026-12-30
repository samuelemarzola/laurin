/**
 * A newsroom's server that answers 429 is refusing this client, not one address: its feed, article pages
 * and photos are all behind the same limit. This module remembers the refusal per host, so the secondary
 * requests (photos, logos, article pages) pause together instead of knocking on every page view, which
 * could keep the limit alive.
 *
 * Feed reads deliberately do not wait here: they already slow down after failures (due-feeds.ts), and they
 * are the probe that finds out the site is open again. If they waited too, photo requests could renew the
 * pause again and again and the feed would never get its turn.
 *
 * The state is in memory: after a restart the first refusal rebuilds it, so it is not worth a table.
 */

const TOO_MANY_REQUESTS = 429;
/** Pause when the server gives no Retry-After; close to the longest gap between two reads of a failing feed. */
const DEFAULT_COOLDOWN_MS = 6 * 60 * 60_000;
/** A mistaken Retry-After must not silence a newsroom for weeks. */
const MAX_COOLDOWN_MS = 24 * 60 * 60_000;

export class HostCooldown {
  private readonly pausedUntil = new Map<string, number>();

  isPaused(url: string, now = Date.now()): boolean {
    return (this.pausedUntil.get(hostOf(url)) ?? 0) > now;
  }

  /** Starts a pause on 429 and ends it on the first successful answer; other errors say nothing about limits. */
  record(url: string, response: Response, now = Date.now()): void {
    if (response.status === TOO_MANY_REQUESTS) {
      this.pausedUntil.set(hostOf(url), now + cooldownFrom(response.headers.get("retry-after"), now));
    } else if (response.ok) {
      this.pausedUntil.delete(hostOf(url));
    }
  }
}

/** Shared by every request to the newsrooms' sites. */
export const hostCooldown = new HostCooldown();

/** `fetch` for secondary requests: fails at once, without touching the network, while the host is paused. */
export async function politeFetch(url: string, init: RequestInit, cooldown = hostCooldown): Promise<Response> {
  if (cooldown.isPaused(url)) throw new Error(`${hostOf(url)} is paused after HTTP ${TOO_MANY_REQUESTS}`);

  const response = await fetch(url, init);
  cooldown.record(url, response);
  return response;
}

function hostOf(url: string): string {
  return new URL(url).host;
}

/** Retry-After is either a number of seconds or an HTTP date. */
function cooldownFrom(retryAfter: string | null, now: number): number {
  if (!retryAfter) return DEFAULT_COOLDOWN_MS;

  const seconds = Number(retryAfter);
  const duration = Number.isNaN(seconds) ? Date.parse(retryAfter) - now : seconds * 1000;
  return duration > 0 ? Math.min(duration, MAX_COOLDOWN_MS) : DEFAULT_COOLDOWN_MS;
}
