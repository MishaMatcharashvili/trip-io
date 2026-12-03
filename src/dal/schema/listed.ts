import {
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { place } from "./catalogue.ts";
import { tstz } from "./columns.ts";

export const listedMatch = pgEnum("listed_match", [
  "phone",
  "name",
  "added",
  "manual",
  "unsure",
  "unplaced",
]);

// A place as another website lists it (src/bll/listed-places.ts): the facts
// only, and which catalogue place it is when that is known. One that cannot be
// put on the map is kept here with no place. `manual` is a person's answer, and
// a re-read leaves it alone.
export const listedPlace = pgTable(
  "listed_place",
  {
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    name: text("name").notNull(),
    nameAlt: text("name_alt"),
    phone: text("phone"),
    address: text("address"),
    city: text("city"),
    url: text("url").notNull(),
    placeId: uuid("place_id").references(() => place.id, {
      onDelete: "set null",
    }),
    match: listedMatch("match").notNull(),
    checkedAt: tstz("checked_at"),
  },
  (t) => [
    primaryKey({ columns: [t.source, t.sourceId] }),
    index("listed_place_place_idx").on(t.placeId),
  ],
);
