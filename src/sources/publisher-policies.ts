/**
 * What each newsroom lets Laurin show. By default a story is title, excerpt (max 280 characters), preview
 * photo and link. An outlet can ask for less (the page /per-le-testate.html promises it):
 *
 * - "senza-immagini": no preview photo; the page shows the outlet's logo placeholder instead.
 * - "solo-titoli": title and link only, no excerpt and no photo.
 *
 * The rules live in the PUBLISHER_POLICIES environment variable, e.g. "stol:solo-titoli,salto:senza-immagini",
 * so a request can be honoured with a config change and a restart, no code change or deploy. Applied where
 * content leaves the server: the article API (page and RSS) and the image proxy, so a photo cannot be fetched
 * by id either.
 */
import { config } from "../config.js";

export type PublisherPolicy = "senza-immagini" | "solo-titoli";

const KNOWN_POLICIES: readonly PublisherPolicy[] = ["senza-immagini", "solo-titoli"];

/** "slug:policy,slug:policy" → Map; unknown policies are ignored rather than guessed. */
export function parsePublisherPolicies(raw: string): Map<string, PublisherPolicy> {
  const policies = new Map<string, PublisherPolicy>();
  for (const entry of raw.split(",")) {
    const [slug, policy] = entry.split(":").map((part) => part.trim().toLowerCase());
    if (slug && KNOWN_POLICIES.includes(policy as PublisherPolicy)) policies.set(slug, policy as PublisherPolicy);
  }
  return policies;
}

const policies = parsePublisherPolicies(config.publisherPolicies);

export function allowsImages(sourceSlug: string, rules = policies): boolean {
  return !rules.has(sourceSlug);
}

export function allowsExcerpt(sourceSlug: string, rules = policies): boolean {
  return rules.get(sourceSlug) !== "solo-titoli";
}

/** The story's content as the outlet allows it to be shown. */
export function applyPublisherPolicy<T extends { summary: string | null; imageUrl: string | null }>(
  sourceSlug: string,
  content: T,
  rules = policies,
): T {
  return {
    ...content,
    summary: allowsExcerpt(sourceSlug, rules) ? content.summary : null,
    imageUrl: allowsImages(sourceSlug, rules) ? content.imageUrl : null,
  };
}
