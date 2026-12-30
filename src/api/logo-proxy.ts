import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import type { Database } from "../db/client.js";
import { sources } from "../db/schema.js";
import { politeFetch } from "../ingestion/host-cooldown.js";

const CACHE_TTL_MS = 24 * 60 * 60_000;
const MAX_LOGO_BYTES = 512 * 1024;

interface CachedLogo {
  contentType: string;
  body: Buffer;
  expiresAt: number;
}

/** Public path of a source's logo: icons are served through this server, never hotlinked by readers. */
export function logoPath(slug: string, logoUrl: string | null): string | null {
  if (!logoUrl) return null;
  return logoUrl.startsWith("/") ? logoUrl : `/api/logos/${encodeURIComponent(slug)}`;
}

export async function registerLogoProxy(app: FastifyInstance, db: Database): Promise<void> {
  const cache = new Map<string, CachedLogo>();

  app.get<{ Params: { slug: string } }>(
    "/api/logos/:slug",
    { schema: { params: { type: "object", properties: { slug: { type: "string", maxLength: 100 } }, required: ["slug"] } } },
    async (request, reply) => {
      const { slug } = request.params;
      const cached = cache.get(slug);
      if (cached && cached.expiresAt > Date.now()) {
        return reply.header("Cache-Control", "public, max-age=86400").type(cached.contentType).send(cached.body);
      }

      const [source] = await db.select({ logoUrl: sources.logoUrl }).from(sources).where(eq(sources.slug, slug)).limit(1);
      if (!source?.logoUrl || source.logoUrl.startsWith("/")) return reply.code(404).send({ error: "No logo" });

      try {
        const response = await politeFetch(source.logoUrl, {
          headers: { "User-Agent": config.userAgent, Accept: "image/*" },
          redirect: "follow",
          signal: AbortSignal.timeout(config.fetchTimeoutMs),
        });
        const contentType = response.headers.get("content-type") ?? "";
        const body = Buffer.from(await response.arrayBuffer());
        if (!response.ok || body.length > MAX_LOGO_BYTES || !/^image\/|octet-stream/.test(contentType)) {
          return reply.code(502).send({ error: "Logo unavailable" });
        }

        const type = contentType.startsWith("image/") ? contentType : "image/x-icon";
        cache.set(slug, { contentType: type, body, expiresAt: Date.now() + CACHE_TTL_MS });
        return reply.header("Cache-Control", "public, max-age=86400").type(type).send(body);
      } catch {
        return reply.code(502).send({ error: "Logo unavailable" });
      }
    },
  );
}
