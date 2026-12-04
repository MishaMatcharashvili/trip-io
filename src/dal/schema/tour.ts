import {
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
} from "drizzle-orm/pg-core";
import { geography, tstz } from "./columns.ts";
import { listedPlace } from "./listed.ts";

export const tourKind = pgEnum("tour_kind", ["tour", "route"]);
export const tourDifficulty = pgEnum("tour_difficulty", [
  "easy",
  "moderate",
  "hard",
]);
export const tourDurationUnit = pgEnum("tour_duration_unit", [
  "minute",
  "hour",
  "day",
]);
export const tourStopRole = pgEnum("tour_stop_role", [
  "self",
  "within",
  "mentioned",
]);

// Tours and walking routes another website describes (src/bll/priority-tours.ts,
// docs/priority-tours.md): the facts only. A re-read replaces one site's rows.
export const priorityTour = pgTable(
  "priority_tour",
  {
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    kind: tourKind("kind").notNull(),
    name: text("name").notNull(),
    nameAlt: text("name_alt"),
    url: text("url").notNull(),
    urlAlt: text("url_alt"),
    region: text("region"),
    town: text("town"),
    categories: text("categories").array().notNull(),
    seasons: text("seasons").array().notNull(),
    durationValue: integer("duration_value"),
    durationUnit: tourDurationUnit("duration_unit"),
    distanceKm: real("distance_km"),
    difficulty: tourDifficulty("difficulty"),
    languages: text("languages").array().notNull(),
    includes: text("includes").array().notNull(),
    excludes: text("excludes").array().notNull(),
    equipment: text("equipment").array().notNull(),
    // [{ km, from }]: how far it is from towns and airports.
    distances: jsonb("distances").notNull(),
    // [{ day, hours }], as the site words them.
    openingHours: jsonb("opening_hours").notNull(),
    price: text("price"),
    phone: text("phone"),
    website: text("website"),
    address: text("address"),
    pins: geography("MultiPoint")("pins"),
    rating: real("rating"),
    reviewCount: integer("review_count").notNull(),
    checkedAt: tstz("checked_at"),
  },
  (t) => [
    primaryKey({ columns: [t.source, t.sourceId] }),
    index("priority_tour_pins_idx").using("gist", t.pins),
  ],
);

// The places a tour goes by, as pages of the same site: which catalogue place
// each is stays in listed_place, so a pairing corrected there is corrected here.
export const priorityTourStop = pgTable(
  "priority_tour_stop",
  {
    source: text("source").notNull(),
    tourId: text("tour_id").notNull(),
    pageId: text("page_id").notNull(),
    role: tourStopRole("role").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.source, t.tourId, t.pageId] }),
    foreignKey({
      name: "priority_tour_stop_tour_fk",
      columns: [t.source, t.tourId],
      foreignColumns: [priorityTour.source, priorityTour.sourceId],
    }).onDelete("cascade"),
    foreignKey({
      name: "priority_tour_stop_listing_fk",
      columns: [t.source, t.pageId],
      foreignColumns: [listedPlace.source, listedPlace.sourceId],
    }).onDelete("cascade"),
    index("priority_tour_stop_page_idx").on(t.source, t.pageId),
  ],
);
