import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Full logos (wordmarks) of the outlets, self-hosted under public/logos/wordmarks/<slug>.svg|webp.
 * Taken from each outlet's own site header; sources without one keep their square icon.
 */
const WORDMARK_DIR = path.resolve(process.cwd(), "public", "logos", "wordmarks");

export function wordmarkPath(slug: string): string | null {
  for (const extension of ["svg", "webp"]) {
    if (existsSync(path.join(WORDMARK_DIR, `${slug}.${extension}`))) return `/logos/wordmarks/${slug}.${extension}`;
  }
  return null;
}
