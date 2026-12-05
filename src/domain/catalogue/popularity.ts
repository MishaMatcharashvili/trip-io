import { type Rating, ratingScore, standing } from "./ratings.ts";

// How much a sight is what travellers come for: what the review sites say of
// it, how many of the local guide sites list it, how many of their tours stop
// there, and whether a person checked it. A number to order by, nothing more:
// the catalogue says what exists, this says which of it to show first.

export type Fame = {
  /** What a review site gives it, with its rank in its town when the site ranks. */
  rating?: Rating;
  /** Guide sites that list it (listed_place). */
  listedBy: number;
  /** Guide tours that stop there (priority_tour_stop). */
  tours: number;
  curated: boolean;
};

/** Past this many, another listing or tour says nothing new. */
const LISTED_ENOUGH = 3;
const TOURS_ENOUGH = 5;

/**
 * Higher is better known. A town's top ranks weigh most, then a rating many
 * people gave, then the guides; a sight nobody rates, lists or tours scores 0.
 */
export function popularity(f: Fame): number {
  const rated = f.rating
    ? 2 * standing(f.rating.rank) +
      Math.max(0, ratingScore(f.rating) - 4) * 2 +
      Math.log10(1 + f.rating.count) / 4
    : 0;
  return (
    rated +
    0.5 * Math.min(f.listedBy, LISTED_ENOUGH) +
    0.3 * Math.min(f.tours, TOURS_ENOUGH) +
    (f.curated ? 0.5 : 0)
  );
}
