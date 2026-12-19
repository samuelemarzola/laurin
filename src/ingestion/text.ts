import * as cheerio from "cheerio";

const SUMMARY_MAX_LENGTH = 280;
const TITLE_MAX_LENGTH = 500;

export function stripHtml(value: string): string {
  return cheerio.load(`<body>${value}</body>`)("body").text();
}

export function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;

  const cut = value.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function cleanTitle(value: string): string {
  return truncate(collapseWhitespace(stripHtml(value)), TITLE_MAX_LENGTH);
}

/** Only a short excerpt is kept: the full text stays on the publisher's site. */
export function cleanSummary(value: string | null | undefined): string | null {
  if (!value) return null;

  const text = collapseWhitespace(stripHtml(value));
  return text ? truncate(text, SUMMARY_MAX_LENGTH) : null;
}

export function resolveUrl(href: string | null | undefined, baseUrl: string): string | null {
  if (!href) return null;

  try {
    return new URL(href.trim(), baseUrl).toString();
  } catch {
    return null;
  }
}

/** Day-first dates as local listings print them: "06.12.2026", "6/12/2026", "06-12-2026". */
const DAY_FIRST_DATE = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*$/;

/**
 * Reads a feed or page date. JavaScript's own parser takes "06.12.2026" as 12 June, so day-first dates
 * are read here first. They carry no time: they are set to midday in South Tyrol (11:00 UTC in winter),
 * and the feed processor pulls any time still in the future back to the moment the story was found.
 */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;

  const dayFirst = DAY_FIRST_DATE.exec(value);
  if (dayFirst) {
    const [, day, month, year] = dayFirst.map(Number);
    const date = new Date(Date.UTC(year!, month! - 1, day!, 11));
    // Rejects impossible dates such as 31.02, which Date.UTC would roll over into March
    return date.getUTCDate() === day && date.getUTCMonth() === month! - 1 ? date : null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
