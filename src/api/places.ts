/**
 * GET /api/places: the districts and municipalities of Alto Adige with how many stories named each one
 * today and over the stored week. The page builds its "Il tuo paese" picker from it, so the names live
 * in one place (src/places/gazetteer.ts) and the counts show where something is happening.
 */
import { gt, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type { Database } from "../db/client.js";
import { articles } from "../db/schema.js";
import { DISTRICTS, MUNICIPALITIES, placeTagsFor, type LocalizedName } from "../places/gazetteer.js";

interface PlaceCounts {
  today: number;
  week: number;
}

export interface PlaceEntry extends PlaceCounts {
  slug: string;
  name: LocalizedName;
}

export interface DistrictEntry extends PlaceEntry {
  municipalities: PlaceEntry[];
}

interface TaggedStory {
  publishedAt: Date;
  places: string[];
}

const DAY_MS = 24 * 60 * 60_000;
const WEEK_MS = 7 * DAY_MS;

/** The stored week's stories that name at least one place: a few hundred rows, counted in memory. */
async function taggedStories(db: Database, since: Date): Promise<TaggedStory[]> {
  return db
    .select({ publishedAt: articles.publishedAt, places: sql<string[]>`${articles.places}` })
    .from(articles)
    .where(sql`${gt(articles.publishedAt, since)} and cardinality(${articles.places}) > 0`);
}

/**
 * Counts per place. A district counts each story once even when it names the district and two of its
 * municipalities, which is why this works on the stories rather than on summed tag counts.
 */
export function countPlaces(stories: readonly TaggedStory[], now: Date): DistrictEntry[] {
  const dayStart = now.getTime() - DAY_MS;
  const counter = (tags: ReadonlySet<string>): PlaceCounts => {
    let today = 0;
    let week = 0;
    for (const story of stories) {
      if (!story.places.some((tag) => tags.has(tag))) continue;
      week++;
      if (story.publishedAt.getTime() > dayStart) today++;
    }
    return { today, week };
  };

  return DISTRICTS.map((district) => ({
    slug: district.slug,
    name: district.name,
    ...counter(new Set(placeTagsFor(district.slug))),
    municipalities: MUNICIPALITIES.filter((municipality) => municipality.district === district.slug).map((municipality) => ({
      slug: municipality.slug,
      name: municipality.name,
      ...counter(new Set([municipality.slug])),
    })),
  }));
}

export function registerPlacesRoute(app: FastifyInstance, db: Database): void {
  app.get("/api/places", async (_request, reply) => {
    const now = new Date();
    const stories = await taggedStories(db, new Date(now.getTime() - WEEK_MS));
    reply.header("Cache-Control", "public, max-age=300");
    return { districts: countPlaces(stories, now) };
  });
}
