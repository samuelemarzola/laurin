function readString(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback;
}

function readBoolean(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (["1", "true", "yes", "on"].includes(raw)) return true;
  if (["0", "false", "no", "off"].includes(raw)) return false;
  throw new Error(`Environment variable ${name} must be true or false, got "${raw}"`);
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;

  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

/**
 * Public address of the site, like https://laurin.bz.it, without a trailing slash. Used in the RSS feed,
 * the sitemap, canonical links and the crawler's name. Empty: taken from each request (fine locally, but
 * behind a proxy the request may say http).
 */
const siteUrl = readString("SITE_URL", "").replace(/\/+$/, "");

/**
 * How Laurin introduces itself to the newsrooms' servers. A webmaster who finds it in the logs should be
 * one click away from who runs it and how to opt out, so the default points at the page for newsrooms.
 */
const defaultUserAgent = siteUrl ? `Laurin/1.0 (+${siteUrl}/per-le-testate.html)` : "Laurin/1.0";

export const config = {
  databaseUrl: readString("DATABASE_URL", "postgres://news:news@localhost:5432/news_aggregator"),
  /** Connections kept open to Postgres; free hosted plans (Supabase) allow only a handful. */
  databasePoolMax: readPositiveInt("DATABASE_POOL_MAX", 10),
  port: readPositiveInt("PORT", 3000),
  host: readString("HOST", "0.0.0.0"),
  retentionDays: readPositiveInt("RETENTION_DAYS", 7),
  schedulerTickCron: readString("SCHEDULER_TICK_CRON", "*/5 * * * *"),
  cleanupCron: readString("CLEANUP_CRON", "0 3 * * *"),
  /**
   * In-process cron. Off on hosting that may stop an idle app: there an external cron calls
   * /api/cron/<job> (or runs `node dist/cli/run-jobs.js <job>`) instead.
   */
  schedulerEnabled: readBoolean("SCHEDULER_ENABLED", true),
  /** Shared secret for /api/cron/*. Empty: the endpoints are switched off. */
  cronSecret: readString("CRON_SECRET", ""),
  fetchTimeoutMs: readPositiveInt("FETCH_TIMEOUT_MS", 15_000),
  userAgent: readString("USER_AGENT", defaultUserAgent),
  logLevel: readString("LOG_LEVEL", "info"),
  siteUrl,
  /**
   * GoatCounter count endpoint, like https://laurin.goatcounter.com/count (cookieless, open source).
   * Empty: no analytics script is loaded at all.
   */
  goatcounterEndpoint: readString("GOATCOUNTER_ENDPOINT", ""),
  /** Per-outlet limits, e.g. "stol:solo-titoli,salto:senza-immagini" (see src/sources/publisher-policies.ts). */
  publisherPolicies: readString("PUBLISHER_POLICIES", ""),
} as const;
