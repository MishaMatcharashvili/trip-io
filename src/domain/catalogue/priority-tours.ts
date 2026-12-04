import type { LonLat } from "../geo.ts";

// Tours and walking routes another website describes, kept as a table of their
// own (docs/priority-tours.md). Only the facts: what one is called, what it
// takes, who runs it and where it goes — never the site's prose, pictures or
// its visitors' words.

export type TourKind = "tour" | "route";
export type TourDifficulty = "easy" | "moderate" | "hard";
export type TourDuration = { value: number; unit: "minute" | "hour" | "day" };

/**
 * How a place belongs to a tour: it is the tour's own pin, it contains the
 * tour (a gorge, a national park), or the tour's text points to it.
 */
export type StopRole = "self" | "within" | "mentioned";

/** Another page of the same site, so far only possibly a place. */
export type TourStop = { pageId: string; role: StopRole };

export type PriorityTour = {
  /** The site, as a slug: with `sourceId`, what a re-read updates. */
  source: string;
  sourceId: string;
  kind: TourKind;
  /** As the site writes it, usually in Georgian. */
  name: string;
  /** Its English name, where the site gives one. */
  nameAlt: string | null;
  url: string;
  urlAlt: string | null;
  /** The region and town the site files it under, in Georgian. */
  region: string | null;
  town: string | null;
  categories: string[];
  /** The best time to go, as the site words it. */
  seasons: string[];
  duration: TourDuration | null;
  distanceKm: number | null;
  difficulty: TourDifficulty | null;
  languages: string[];
  includes: string[];
  excludes: string[];
  equipment: string[];
  /** How far it is from elsewhere: "163 km from Tbilisi". */
  distances: { km: number; from: string }[];
  openingHours: { day: string; hours: string }[];
  /** The price as written: a number, or a whole table run together. */
  price: string | null;
  phone: string | null;
  website: string | null;
  /** Where it starts or is met, in words and on the map: often one pin. */
  address: string | null;
  pins: LonLat[];
  rating: number | null;
  reviewCount: number;
  stops: TourStop[];
};

/** A website that describes tours. The adapters are in src/infra. */
export type TourSource = {
  source: string;
  read(): Promise<PriorityTour[]>;
};

const strength: Record<StopRole, number> = {
  self: 0,
  within: 1,
  mentioned: 2,
};

/**
 * The stops that are places: pages the site's listings know of. A page named
 * twice is one stop, in the closest of its roles.
 */
export function placeStops(
  stops: readonly TourStop[],
  listed: ReadonlySet<string>,
): TourStop[] {
  const found = new Map<string, StopRole>();
  for (const { pageId, role } of stops) {
    if (!listed.has(pageId)) continue;
    const held = found.get(pageId);
    if (!held || strength[role] < strength[held]) found.set(pageId, role);
  }
  return [...found].map(([pageId, role]) => ({ pageId, role }));
}
