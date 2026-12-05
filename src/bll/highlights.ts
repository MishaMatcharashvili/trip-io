import { type HighlightRow, highlightSights } from "../dal/places.ts";
import { countUse } from "../dal/usage.ts";
import {
  type Destination,
  destination,
} from "../domain/catalogue/destinations.ts";
import type { Rating } from "../domain/catalogue/ratings.ts";
import type { Constraints } from "../domain/trip/generate/constraints.ts";
import {
  HIGHLIGHT_POOL,
  highlightCategories,
  highlightCount,
  type PlaceHighlights,
  rankHighlights,
} from "../domain/trip/generate/highlights.ts";
import type { Candidate } from "../domain/trip/generate/plan.ts";
import { sketchTrip } from "../domain/trip/generate/sketch.ts";

// The cards on /new (src/domain/trip/generate/highlights.ts): for each place
// on the route, the sights of what the traveller enjoys, best known first, by
// the guides and the review sites together. Read once when the traveller is
// ready to choose; shuffling happens in the browser. Nothing here writes.

export type HighlightsDeps = {
  find: typeof highlightSights;
  /** What the review sites rate in a destination, of these categories (ratings.ts). */
  rated: (
    d: Destination,
    categories: readonly string[],
  ) => Promise<Candidate[]>;
  count: (key: string, windowSeconds: number, now: Date) => Promise<number>;
  now: () => Date;
};

export type HighlightsResult =
  | { ok: true; places: PlaceHighlights[] }
  | { ok: false; reason: "rate-limited" };

/** Read when the cards are put down, and again when the route or interests change. */
const PER_MINUTE = 10;
const PER_DAY = 150;
/** Sights per place read from the catalogue, to be ranked with the ratings. */
const READ_PER_PLACE = 40;

export async function highlightsFor(
  userId: string,
  c: Constraints,
  overrides: Partial<HighlightsDeps> & Pick<HighlightsDeps, "rated">,
): Promise<HighlightsResult> {
  const deps: HighlightsDeps = {
    find: highlightSights,
    count: countUse,
    now: () => new Date(),
    ...overrides,
  };
  const now = deps.now();
  if (
    (await deps.count(`highlights:user:${userId}:m`, 60, now)) > PER_MINUTE ||
    (await deps.count(`highlights:user:${userId}:d`, 86_400, now)) > PER_DAY
  ) {
    return { ok: false, reason: "rate-limited" };
  }

  const categories = highlightCategories(c.interests);
  const sketch = sketchTrip(c);
  const places = await Promise.all(
    [...new Set(c.places)].flatMap((slug) => {
      const d = destination(slug);
      if (!d) return [];
      return [
        Promise.all([
          deps.find(d.match, categories, READ_PER_PLACE),
          // A rating is a preference: without one the guides still order them.
          deps.rated(d, categories).catch(() => []),
        ]).then(
          ([rows, rated]): PlaceHighlights => ({
            place: d.slug,
            count: highlightCount(sketch, d.slug),
            pool: rankHighlights(
              withRatings(rows, rated, categories).map((s) => ({
                ...s,
                place: d.slug,
              })),
              c.interests,
              HIGHLIGHT_POOL,
            ),
          }),
        ),
      ];
    }),
  );
  return { ok: true, places };
}

/**
 * The catalogue's sights with the ratings the review sites give them, and the
 * rated ones the guides did not bring up, as long as they are of the kinds
 * the cards may show.
 */
function withRatings(
  rows: readonly HighlightRow[],
  rated: readonly Candidate[],
  categories: readonly string[],
): (HighlightRow & { rating?: Rating })[] {
  const ratings = new Map(
    rated.flatMap((r) => (r.rating ? [[r.id, r.rating] as const] : [])),
  );
  const known = new Set(rows.map((r) => r.id));
  return [
    ...rows.map((r) => {
      const rating = ratings.get(r.id);
      return rating ? { ...r, rating } : r;
    }),
    ...rated
      .filter((r) => !known.has(r.id) && categories.includes(r.category))
      .map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        curated: r.tier === "curated",
        listedBy: 0,
        tours: 0,
        ...(r.rating ? { rating: r.rating } : {}),
      })),
  ];
}
