import { sql } from "drizzle-orm";
import type { PriorityTour } from "../domain/catalogue/priority-tours.ts";
import { db } from "./client.ts";
import { withTransaction } from "./tx.ts";

// `priority_tour` and `priority_tour_stop`: the tours and routes another website
// describes, and the places each goes by.

/** The pages one site's listings know of, with the catalogue place of each. */
export async function listedPages(
  source: string,
): Promise<Map<string, string | null>> {
  const rows = await db.execute(sql`
    SELECT source_id, place_id FROM listed_place WHERE source = ${source}
  `);
  return new Map(
    rows.rows.map((r) => [
      r.source_id as string,
      (r.place_id as string | null) ?? null,
    ]),
  );
}

const multiPoint = (pins: PriorityTour["pins"]) =>
  pins.length > 0
    ? `MULTIPOINT(${pins.map(([lon, lat]) => `(${lon} ${lat})`).join(",")})`
    : null;

/**
 * Writes one site's tours in place of those it held, all or none: a tour the
 * site no longer shows goes, and so do the stops it no longer names.
 */
export async function replaceTours(
  source: string,
  tours: readonly PriorityTour[],
): Promise<void> {
  const rows = JSON.stringify(
    tours.map((t) => ({
      source_id: t.sourceId,
      kind: t.kind,
      name: t.name,
      name_alt: t.nameAlt,
      url: t.url,
      url_alt: t.urlAlt,
      region: t.region,
      town: t.town,
      categories: t.categories,
      seasons: t.seasons,
      duration_value: t.duration?.value ?? null,
      duration_unit: t.duration?.unit ?? null,
      distance_km: t.distanceKm,
      difficulty: t.difficulty,
      languages: t.languages,
      includes: t.includes,
      excludes: t.excludes,
      equipment: t.equipment,
      distances: t.distances,
      opening_hours: t.openingHours,
      price: t.price,
      phone: t.phone,
      website: t.website,
      address: t.address,
      pins: multiPoint(t.pins),
      rating: t.rating,
      review_count: t.reviewCount,
    })),
  );
  const stops = JSON.stringify(
    tours.flatMap((t) =>
      t.stops.map((s) => ({
        tour_id: t.sourceId,
        page_id: s.pageId,
        role: s.role,
      })),
    ),
  );

  await withTransaction(async (tx) => {
    // The stops go with their tours.
    await tx.execute(sql`DELETE FROM priority_tour WHERE source = ${source}`);
    await tx.execute(sql`
      INSERT INTO priority_tour
        (source, source_id, kind, name, name_alt, url, url_alt, region, town,
         categories, seasons, duration_value, duration_unit, distance_km,
         difficulty, languages, includes, excludes, equipment, distances,
         opening_hours, price, phone, website, address, pins, rating,
         review_count)
      SELECT ${source}, t.source_id, t.kind::tour_kind, t.name, t.name_alt,
             t.url, t.url_alt, t.region, t.town, t.categories, t.seasons,
             t.duration_value, t.duration_unit::tour_duration_unit,
             t.distance_km, t.difficulty::tour_difficulty, t.languages,
             t.includes, t.excludes, t.equipment, t.distances, t.opening_hours,
             t.price, t.phone, t.website, t.address,
             ST_GeogFromText(t.pins), t.rating, t.review_count
      FROM json_to_recordset(${rows}::json) AS t(
        source_id text, kind text, name text, name_alt text, url text,
        url_alt text, region text, town text, categories text[],
        seasons text[], duration_value int, duration_unit text,
        distance_km real, difficulty text, languages text[], includes text[],
        excludes text[], equipment text[], distances jsonb,
        opening_hours jsonb, price text, phone text, website text,
        address text, pins text, rating real, review_count int)
    `);
    await tx.execute(sql`
      INSERT INTO priority_tour_stop (source, tour_id, page_id, role)
      SELECT ${source}, s.tour_id, s.page_id, s.role::tour_stop_role
      FROM json_to_recordset(${stops}::json)
        AS s(tour_id text, page_id text, role text)
    `);
  });
}
