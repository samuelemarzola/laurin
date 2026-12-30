import { isIP } from "node:net";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import sharp from "sharp";
import { config } from "../config.js";
import type { Database } from "../db/client.js";
import { articles, sources } from "../db/schema.js";
import { allowsImages } from "../sources/publisher-policies.js";
import { politeFetch } from "../ingestion/host-cooldown.js";
import { upgradeImageUrl } from "../ingestion/image-url.js";

/** Widths the page asks for in its srcset; anything else is rounded up to the next one. */
export const IMAGE_WIDTHS = [320, 480, 640, 960, 1280, 1600, 1920] as const;
/** Anything narrower is an icon or a thumbnail that would look grainy at any card size. */
const MIN_SOURCE_WIDTH = 200;
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 400;

interface CachedImage {
  body: Buffer;
  contentType: string;
}

/**
 * Publishers' photos come at full size for cards a few hundred pixels wide.
 * They are resized here to WebP. The source URL is read from the article row, never from the request,
 * so this endpoint cannot be pointed at arbitrary hosts.
 */
export async function registerImageProxy(app: FastifyInstance, db: Database): Promise<void> {
  const cache = new Map<string, CachedImage>();

  const remember = (key: string, image: CachedImage) => {
    cache.delete(key);
    cache.set(key, image);
    if (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
  };

  app.get<{ Params: { id: number }; Querystring: { w?: number } }>(
    "/api/images/:id",
    {
      schema: {
        params: { type: "object", properties: { id: { type: "integer", minimum: 1 } }, required: ["id"] },
        querystring: { type: "object", properties: { w: { type: "integer", minimum: 1, maximum: 4000 } }, additionalProperties: false },
      },
    },
    async (request, reply) => {
      const width = snapWidth(request.query.w ?? 640);
      const key = `${request.params.id}:${width}`;
      const sendImage = (image: CachedImage) =>
        reply.header("Cache-Control", "public, max-age=604800, immutable").type(image.contentType).send(image.body);

      const cached = cache.get(key);
      if (cached) {
        remember(key, cached);
        return sendImage(cached);
      }

      const [article] = await db
        .select({ imageUrl: articles.imageUrl, sourceSlug: sources.slug })
        .from(articles)
        .innerJoin(sources, eq(articles.sourceId, sources.id))
        .where(eq(articles.id, request.params.id))
        .limit(1);
      // An outlet that asked for no photos (PUBLISHER_POLICIES) gets none here either, even by direct address
      if (article && !allowsImages(article.sourceSlug)) return reply.code(404).send({ error: "No image" });
      const sourceUrl = upgradeImageUrl(article?.imageUrl);
      if (!sourceUrl || !isPublicHttpUrl(sourceUrl)) return reply.code(404).send({ error: "No image" });

      try {
        const source = await downloadImage(sourceUrl);
        const image = sharp(source, { failOn: "none" });
        const { width: sourceWidth = 0 } = await image.metadata();
        if (sourceWidth < MIN_SOURCE_WIDTH) return reply.code(404).send({ error: "Image too small" });

        const body = await image
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 80, smartSubsample: true })
          .toBuffer();
        const resized = { body, contentType: "image/webp" };
        remember(key, resized);
        return sendImage(resized);
      } catch {
        return reply.code(502).send({ error: "Image unavailable" });
      }
    },
  );
}

export function snapWidth(requested: number): number {
  return IMAGE_WIDTHS.find((width) => width >= requested) ?? IMAGE_WIDTHS.at(-1)!;
}

/** Feed data is third-party input: refuse loopback, private and link-local targets. */
export function isPublicHttpUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) return false;
  if (!isIP(host)) return true;

  return !/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80:)/.test(host);
}

async function downloadImage(url: string): Promise<Buffer> {
  const response = await politeFetch(url, {
    headers: { "User-Agent": config.userAgent, Accept: "image/avif,image/webp,image/*;q=0.8" },
    redirect: "follow",
    signal: AbortSignal.timeout(config.fetchTimeoutMs),
  });
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (!response.ok || declared > MAX_SOURCE_BYTES) throw new Error(`HTTP ${response.status}`);

  const body = Buffer.from(await response.arrayBuffer());
  if (body.length > MAX_SOURCE_BYTES) throw new Error("Image too large");
  return body;
}
