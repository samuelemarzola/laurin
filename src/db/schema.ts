import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import type { ScraperConfig } from "../ingestion/types.js";

export const languageEnum = pgEnum("language", ["it", "de", "lld"]);

export const sourceTypeEnum = pgEnum("source_type", [
  "newspaper",
  "portal",
  "agency",
  "tv",
  "radio",
  "institutional",
  "service",
]);

export const ingestionMethodEnum = pgEnum("ingestion_method", ["rss", "scraping", "kontent"]);

export const contentTypeEnum = pgEnum("content_type", ["article", "video", "notice"]);

export const fetchStatusEnum = pgEnum("fetch_status", ["success", "error"]);

export const publisherGroups = pgTable("publisher_groups", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
});

export const sources = pgTable("sources", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  baseUrl: varchar("base_url", { length: 255 }).notNull(),
  /** Publisher icon found on its home page; null until the logo job finds one */
  logoUrl: varchar("logo_url", { length: 500 }),
  sourceType: sourceTypeEnum("source_type").notNull(),
  publisherGroupId: integer("publisher_group_id").references(() => publisherGroups.id),
  fetchIntervalMinutes: integer("fetch_interval_minutes").notNull().default(30),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feeds = pgTable(
  "feeds",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    url: varchar("url", { length: 500 }).notNull(),
    language: languageEnum("language").notNull(),
    category: varchar("category", { length: 50 }),
    contentType: contentTypeEnum("content_type").notNull().default("article"),
    ingestionMethod: ingestionMethodEnum("ingestion_method").notNull(),
    scraperConfig: jsonb("scraper_config").$type<ScraperConfig>(),
    // Regional feeds (e.g. Trentino-Alto Adige) keep only items matching at least one keyword
    includeKeywords: text("include_keywords").array(),
    isActive: boolean("is_active").notNull().default(true),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
    lastFetchStatus: fetchStatusEnum("last_fetch_status"),
    lastFetchError: text("last_fetch_error"),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("feeds_source_url_unique").on(table.sourceId, table.url)],
);

export const articles = pgTable(
  "articles",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    feedId: integer("feed_id").references(() => feeds.id, { onDelete: "set null" }),
    title: varchar("title", { length: 500 }).notNull(),
    summary: text("summary"),
    url: varchar("url", { length: 1000 }).notNull(),
    imageUrl: varchar("image_url", { length: 1000 }),
    language: languageEnum("language").notNull(),
    category: varchar("category", { length: 50 }),
    /**
     * Municipality and district slugs the story is about (src/places). Null means "not looked at yet":
     * rows stored before the column existed are tagged by the fetch job, an empty list means "no place".
     */
    places: text("places").array(),
    contentType: contentTypeEnum("content_type").notNull().default("article"),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    /** True when the publisher gave no date and published_at is when we first saw the item */
    publishedAtEstimated: boolean("published_at_estimated").notNull().default(false),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("articles_source_url_unique").on(table.sourceId, table.url),
    index("articles_published_at_idx").on(table.publishedAt.desc()),
    index("articles_content_hash_idx").on(table.contentHash),
    index("articles_language_idx").on(table.language),
    // "News from Merano" asks for rows whose places overlap a list: a GIN index answers that directly
    index("articles_places_idx").using("gin", table.places),
  ],
);

export const publisherGroupsRelations = relations(publisherGroups, ({ many }) => ({
  sources: many(sources),
}));

export const sourcesRelations = relations(sources, ({ one, many }) => ({
  publisherGroup: one(publisherGroups, {
    fields: [sources.publisherGroupId],
    references: [publisherGroups.id],
  }),
  feeds: many(feeds),
  articles: many(articles),
}));

export const feedsRelations = relations(feeds, ({ one }) => ({
  source: one(sources, { fields: [feeds.sourceId], references: [sources.id] }),
}));

export const articlesRelations = relations(articles, ({ one }) => ({
  source: one(sources, { fields: [articles.sourceId], references: [sources.id] }),
  feed: one(feeds, { fields: [articles.feedId], references: [feeds.id] }),
}));

export type Language = (typeof languageEnum.enumValues)[number];
export type SourceType = (typeof sourceTypeEnum.enumValues)[number];
export type ContentType = (typeof contentTypeEnum.enumValues)[number];
export type Feed = typeof feeds.$inferSelect;
export type NewArticle = typeof articles.$inferInsert;
