CREATE TYPE "public"."content_type" AS ENUM('article', 'video', 'notice');--> statement-breakpoint
CREATE TYPE "public"."fetch_status" AS ENUM('success', 'error');--> statement-breakpoint
CREATE TYPE "public"."ingestion_method" AS ENUM('rss', 'scraping');--> statement-breakpoint
CREATE TYPE "public"."language" AS ENUM('it', 'de', 'lld');--> statement-breakpoint
CREATE TYPE "public"."source_type" AS ENUM('newspaper', 'portal', 'agency', 'tv', 'radio', 'institutional', 'service');--> statement-breakpoint
CREATE TABLE "articles" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" integer NOT NULL,
	"feed_id" integer,
	"title" varchar(500) NOT NULL,
	"summary" text,
	"url" varchar(1000) NOT NULL,
	"image_url" varchar(1000),
	"language" "language" NOT NULL,
	"category" varchar(50),
	"content_type" "content_type" DEFAULT 'article' NOT NULL,
	"content_hash" varchar(64) NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feeds" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" integer NOT NULL,
	"url" varchar(500) NOT NULL,
	"language" "language" NOT NULL,
	"category" varchar(50),
	"content_type" "content_type" DEFAULT 'article' NOT NULL,
	"ingestion_method" "ingestion_method" NOT NULL,
	"scraper_config" jsonb,
	"include_keywords" text[],
	"is_active" boolean DEFAULT true NOT NULL,
	"last_fetched_at" timestamp with time zone,
	"last_fetch_status" "fetch_status",
	"last_fetch_error" text,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publisher_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	CONSTRAINT "publisher_groups_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(100) NOT NULL,
	"name" varchar(150) NOT NULL,
	"base_url" varchar(255) NOT NULL,
	"source_type" "source_type" NOT NULL,
	"publisher_group_id" integer,
	"fetch_interval_minutes" integer DEFAULT 30 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sources_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_feed_id_feeds_id_fk" FOREIGN KEY ("feed_id") REFERENCES "public"."feeds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feeds" ADD CONSTRAINT "feeds_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_publisher_group_id_publisher_groups_id_fk" FOREIGN KEY ("publisher_group_id") REFERENCES "public"."publisher_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "articles_source_url_unique" ON "articles" USING btree ("source_id","url");--> statement-breakpoint
CREATE INDEX "articles_published_at_idx" ON "articles" USING btree ("published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "articles_content_hash_idx" ON "articles" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "articles_language_idx" ON "articles" USING btree ("language");--> statement-breakpoint
CREATE UNIQUE INDEX "feeds_source_url_unique" ON "feeds" USING btree ("source_id","url");