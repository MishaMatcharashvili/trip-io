import { sql } from "drizzle-orm";
import type {
  KnownPlace,
  ListedPlace,
  Town,
} from "../domain/catalogue/listed-places.ts";
import type { LonLat } from "../domain/geo.ts";
import { db } from "./client.ts";

// `listed_place`: what other websites list, and the catalogue place each one
// is. Also the reads the matching needs from the catalogue, and the one write
// into it, for a listed place it lacks.

export type ListingMatch =
  | "phone"
  | "name"
  | "added"
  | "manual"
  | "unsure"
  | "unplaced";

export type ListedRow = ListedPlace & {
  placeId: string | null;
  match: ListingMatch;
};

/** Every catalogue place a listing may be, with the region it lies in. */
export async function knownPlaces(): Promise<KnownPlace[]> {
  const rows = await db.execute(sql`
    SELECT p.id, p.name, p.name_ka, p.category, p.attrs->'phones' AS phones,
           p.attrs->>'address' AS address,
           ST_X(p.geom::geometry) AS lon, ST_Y(p.geom::geometry) AS lat,
           (SELECT r.name_ka FROM region r WHERE ST_Intersects(r.geom, p.geom)
            ORDER BY r.kind = 'city' DESC LIMIT 1) AS region
    FROM place p
  `);
  return rows.rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    nameKa: (r.name_ka as string | null) ?? null,
    category: r.category as string,
    phones: Array.isArray(r.phones) ? (r.phones as string[]) : [],
    address: (r.address as string | null) ?? null,
    lonLat: [Number(r.lon), Number(r.lat)] as LonLat,
    region: (r.region as string | null) ?? null,
  }));
}

/** The municipalities and cities, by Georgian name, with a point in each. */
export async function towns(): Promise<Town[]> {
  const rows = await db.execute(sql`
    SELECT name_ka, ST_X(poll_point::geometry) AS lon,
           ST_Y(poll_point::geometry) AS lat
    FROM region
  `);
  return rows.rows.map((r) => ({
    nameKa: r.name_ka as string,
    lonLat: [Number(r.lon), Number(r.lat)] as LonLat,
  }));
}

/** The listings of one site that a person settled by hand. */
export async function settledByHand(source: string): Promise<Set<string>> {
  const rows = await db.execute(sql`
    SELECT source_id FROM listed_place
    WHERE source = ${source} AND match = 'manual'
  `);
  return new Set(rows.rows.map((r) => r.source_id as string));
}

/**
 * A listed place the catalogue lacks, added under the site's own id, so a
 * re-read updates it rather than adding it again. Verified when it came with a
 * telephone, the second signal the catalogue's gate asks for; raw otherwise.
 */
export async function addListedPlace(
  listed: ListedPlace,
  names: { name: string; nameKa: string | null },
  category: string,
  [lon, lat]: LonLat,
): Promise<string> {
  const attrs = {
    addedVia: "listing-import",
    phones: listed.phone ? [listed.phone] : [],
    address: listed.address,
    websites: [],
  };
  const tier = listed.phone ? "verified" : "raw";
  const rows = await db.execute(sql`
    INSERT INTO place (id, name, name_ka, category, geom, tier, source, source_id, attrs)
    VALUES (${crypto.randomUUID()}, ${names.name}, ${names.nameKa}, ${category},
            ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography,
            ${tier}, ${listed.source}, ${listed.sourceId},
            ${JSON.stringify(attrs)}::jsonb)
    ON CONFLICT (source, source_id) DO UPDATE SET
      attrs = EXCLUDED.attrs,
      geom = CASE WHEN place.tier = 'curated' THEN place.geom ELSE EXCLUDED.geom END
    RETURNING id
  `);
  return rows.rows[0].id as string;
}

/** Writes one site's listings; a hand-settled one keeps its answer. */
export async function saveListed(rows: readonly ListedRow[]): Promise<void> {
  if (rows.length === 0) return;
  const json = JSON.stringify(
    rows.map((r) => ({
      source: r.source,
      source_id: r.sourceId,
      name: r.name,
      name_alt: r.nameAlt,
      phone: r.phone,
      address: r.address,
      city: r.city,
      url: r.url,
      place_id: r.placeId,
      match: r.match,
    })),
  );
  await db.execute(sql`
    INSERT INTO listed_place
      (source, source_id, name, name_alt, phone, address, city, url, place_id, match)
    SELECT l.source, l.source_id, l.name, l.name_alt, l.phone, l.address, l.city,
           l.url, l.place_id, l.match::listed_match
    FROM json_to_recordset(${json}::json) AS l(
      source text, source_id text, name text, name_alt text, phone text,
      address text, city text, url text, place_id uuid, match text)
    ON CONFLICT (source, source_id) DO UPDATE SET
      name = EXCLUDED.name, name_alt = EXCLUDED.name_alt, phone = EXCLUDED.phone,
      address = EXCLUDED.address, city = EXCLUDED.city, url = EXCLUDED.url,
      place_id = CASE WHEN listed_place.match = 'manual'
                      THEN listed_place.place_id ELSE EXCLUDED.place_id END,
      match = CASE WHEN listed_place.match = 'manual'
                   THEN listed_place.match ELSE EXCLUDED.match END,
      checked_at = now()
  `);
}

export type Listing = {
  source: string;
  name: string;
  phone: string | null;
  address: string | null;
  url: string;
};

/** What websites list about one catalogue place. */
export async function listingsFor(placeId: string): Promise<Listing[]> {
  const rows = await db.execute(sql`
    SELECT source, name, phone, address, url FROM listed_place
    WHERE place_id = ${placeId}
    ORDER BY source, source_id
  `);
  return rows.rows.map((r) => ({
    source: r.source as string,
    name: r.name as string,
    phone: (r.phone as string | null) ?? null,
    address: (r.address as string | null) ?? null,
    url: r.url as string,
  }));
}
