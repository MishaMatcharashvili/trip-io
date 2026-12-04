CREATE TYPE "public"."tour_difficulty" AS ENUM('easy', 'moderate', 'hard');--> statement-breakpoint
CREATE TYPE "public"."tour_duration_unit" AS ENUM('minute', 'hour', 'day');--> statement-breakpoint
CREATE TYPE "public"."tour_kind" AS ENUM('tour', 'route');--> statement-breakpoint
CREATE TYPE "public"."tour_stop_role" AS ENUM('self', 'within', 'mentioned');--> statement-breakpoint
CREATE TABLE "priority_tour" (
	"source" text NOT NULL,
	"source_id" text NOT NULL,
	"kind" "tour_kind" NOT NULL,
	"name" text NOT NULL,
	"name_alt" text,
	"url" text NOT NULL,
	"url_alt" text,
	"region" text,
	"town" text,
	"categories" text[] NOT NULL,
	"seasons" text[] NOT NULL,
	"duration_value" integer,
	"duration_unit" "tour_duration_unit",
	"distance_km" real,
	"difficulty" "tour_difficulty",
	"languages" text[] NOT NULL,
	"includes" text[] NOT NULL,
	"excludes" text[] NOT NULL,
	"equipment" text[] NOT NULL,
	"distances" jsonb NOT NULL,
	"opening_hours" jsonb NOT NULL,
	"price" text,
	"phone" text,
	"website" text,
	"address" text,
	"pins" geography(MultiPoint,4326),
	"rating" real,
	"review_count" integer NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "priority_tour_source_source_id_pk" PRIMARY KEY("source","source_id")
);
--> statement-breakpoint
CREATE TABLE "priority_tour_stop" (
	"source" text NOT NULL,
	"tour_id" text NOT NULL,
	"page_id" text NOT NULL,
	"role" "tour_stop_role" NOT NULL,
	CONSTRAINT "priority_tour_stop_source_tour_id_page_id_pk" PRIMARY KEY("source","tour_id","page_id")
);
--> statement-breakpoint
ALTER TABLE "priority_tour_stop" ADD CONSTRAINT "priority_tour_stop_tour_fk" FOREIGN KEY ("source","tour_id") REFERENCES "public"."priority_tour"("source","source_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "priority_tour_stop" ADD CONSTRAINT "priority_tour_stop_listing_fk" FOREIGN KEY ("source","page_id") REFERENCES "public"."listed_place"("source","source_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "priority_tour_pins_idx" ON "priority_tour" USING gist ("pins");--> statement-breakpoint
CREATE INDEX "priority_tour_stop_page_idx" ON "priority_tour_stop" USING btree ("source","page_id");