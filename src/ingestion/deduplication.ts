import { createHash } from "node:crypto";

export function normalizeTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeContentHash(title: string): string {
  return createHash("sha256").update(normalizeTitle(title)).digest("hex");
}
