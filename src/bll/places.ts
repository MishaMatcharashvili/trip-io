import { type Listing, listingsFor } from "../dal/listed-places.ts";
import {
  countInArea,
  type PlaceCard,
  type PlaceHit,
  placeCards,
  regionAt,
  searchPlaces,
} from "../dal/places.ts";
import type { CategoryGroup } from "../domain/catalogue/categories.ts";
import { destination } from "../domain/catalogue/destinations.ts";
import {
  areaBySlug,
  type FocusAreaSlug,
  focusAreas,
} from "../domain/catalogue/focus-areas.ts";
import { ownSite } from "../domain/catalogue/website.ts";
import { inGeorgiaBbox, type LonLat } from "../domain/geo.ts";
import { type SiteIcon, siteIcon } from "../infra/site-icon.ts";

export type { PlaceHit };

export type CatalogueQuery = {
  q?: string;
  near?: LonLat;
  area?: FocusAreaSlug;
  groups?: CategoryGroup[];
  listed?: boolean;
  limit?: number;
};

/** A screenful of search results. */
const SEARCH_MAX = 50;
/** Every listed place goes on the map: a few thousand pins, clustered. */
const LISTED_MAX = 5_000;

/** The catalogue as a traveller searches and browses it. */
export function searchCatalogue(query: CatalogueQuery): Promise<PlaceHit[]> {
  return searchPlaces({
    q: query.q,
    near: query.near,
    area: query.area ? areaBySlug(query.area).match : undefined,
    groups: query.groups,
    listed: query.listed,
    limit: Math.min(query.limit ?? 20, query.listed ? LISTED_MAX : SEARCH_MAX),
  });
}

export type AreaCount = {
  slug: FocusAreaSlug;
  curated: number;
  verified: number;
};

/** What each focus area holds that a plan may use: Explore's region chips. */
export function catalogueByArea(): Promise<AreaCount[]> {
  return Promise.all(
    focusAreas.map(async (a) => ({
      slug: a.slug,
      ...(await countInArea(a.match)),
    })),
  );
}

/**
 * A place's logo from its own website, or null: no such place, no website of
 * its own (a Facebook page is not one), or nothing usable published there.
 */
export async function placeLogo(placeId: string): Promise<SiteIcon | null> {
  const place = (await placeCards([placeId])).get(placeId);
  const site = ownSite(place?.website);
  return site ? siteIcon(site) : null;
}

/**
 * The destination a point lies in: where a traveller is, from their phone, as
 * the place a trip starts from. The municipality it falls in, not the nearest
 * town centre, so a village goes with its own municipality. Null outside
 * Georgia, or in a region no trip goes to.
 */
export async function destinationAt(
  at: LonLat,
): Promise<{ slug: string; name: string } | null> {
  if (!inGeorgiaBbox(at)) return null;
  const region = await regionAt(at);
  const place = region ? destination(region) : undefined;
  return place ? { slug: place.slug, name: place.name } : null;
}

export type PlaceDetail = PlaceCard & { listings: Listing[] };

/** One place as Explore opens it: what is known, and who else lists it. */
export async function placeDetail(
  placeId: string,
): Promise<PlaceDetail | null> {
  const [cards, listings] = await Promise.all([
    placeCards([placeId]),
    listingsFor(placeId),
  ]);
  const card = cards.get(placeId);
  return card ? { ...card, listings } : null;
}
