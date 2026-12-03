CREATE TYPE "public"."listed_match" AS ENUM('phone', 'name', 'added', 'manual', 'unsure', 'unplaced');--> statement-breakpoint
CREATE TABLE "listed_place" (
	"source" text NOT NULL,
	"source_id" text NOT NULL,
	"name" text NOT NULL,
	"name_alt" text,
	"phone" text,
	"address" text,
	"city" text,
	"url" text NOT NULL,
	"place_id" uuid,
	"match" "listed_match" NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listed_place_source_source_id_pk" PRIMARY KEY("source","source_id")
);
--> statement-breakpoint
ALTER TABLE "listed_place" ADD CONSTRAINT "listed_place_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listed_place_place_idx" ON "listed_place" USING btree ("place_id");