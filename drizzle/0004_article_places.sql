ALTER TABLE "articles" ADD COLUMN "places" text[];--> statement-breakpoint
CREATE INDEX "articles_places_idx" ON "articles" USING gin ("places");