import { type Category, categoryGroups } from "../../catalogue/categories.ts";
import type { Constraints, Interest } from "./constraints.ts";
import type { Candidate, Plan } from "./plan.ts";
import { addDays } from "./schedule.ts";

// What the traveller enjoys decides what the trip goes to see. Not a weight
// the model may trade against a rating: a traveller who chose heritage and
// nature is never sent to a museum, however well travellers rate it, and a day
// in a town with little of what they enjoy is a lighter day, not a day filled
// with something else. Only a sight they asked for by name goes beyond it.
// Meals and beds are not what anybody enjoys: lunch is had whatever was chosen.
// With nothing chosen, everything is open.

/** The kinds of place each interest sends a trip to see. A square is old town and a public space both. */
export const visitCategories = {
  heritage: [
    "historic_site",
    "christian_place_of_worship",
    "muslim_place_of_worship",
    "jewish_place_of_worship",
    "monument",
    "castle",
    "fort",
    "sculpture_statue",
    "public_plaza",
  ],
  nature: categoryGroups.nature,
  culture: [
    "museum",
    "art_gallery",
    "theatre_venue",
    "music_venue",
    "performing_arts_venue",
    "cultural_center",
    "zoo",
    "amusement_park",
    "public_plaza",
  ],
  food: categoryGroups.food,
} as const satisfies Record<Interest, readonly Category[]>;

/** Where a meal or a coffee is had, whatever the traveller enjoys. */
export const MEAL_CATEGORIES = new Set<string>([
  "restaurant",
  "casual_eatery",
  "cafe",
  "coffee_shop",
  "bar",
]);

/** Groups that are never a visit: a bed, a way in and out, a pump. */
const NOT_VISITS = new Set<string>(["lodging", "transport", "services"]);

/** The kinds of place a trip may go to see, or null when every kind may be. */
export function visitable(
  interests: readonly Interest[],
): ReadonlySet<string> | null {
  if (interests.length === 0) return null;
  return new Set(interests.flatMap((i) => visitCategories[i]));
}

/**
 * Every category a trip for these interests may be planned from: what they
 * go to see, where they eat, and where they sleep. Null when nothing narrows
 * it. What the catalogue is asked for, so the share of a destination's places
 * the planner is told of is not spent on places it may not use.
 */
export function plannableCategories(
  interests: readonly Interest[],
): Category[] | null {
  const seen = visitable(interests);
  if (!seen) return null;
  return [
    ...new Set<Category>([
      ...([...seen] as Category[]),
      ...([...MEAL_CATEGORIES] as Category[]),
      ...categoryGroups.lodging,
      ...categoryGroups.transport,
    ]),
  ];
}

/** The traveller may be taken to see this: it is of what they enjoy, or they asked for it by name. */
export function mayVisit(
  place: Pick<Candidate, "id" | "category">,
  c: Pick<Constraints, "interests">,
  required: ReadonlySet<string>,
): boolean {
  if (required.has(place.id)) return true;
  const seen = visitable(c.interests);
  return !seen || seen.has(place.category);
}

/**
 * The candidates a plan may be made from: places to see of what the
 * traveller enjoys and the sights they named, and everywhere to eat and
 * sleep. A winery is a visit for a traveller who chose food and nothing at
 * all for one who did not.
 */
export function withinInterests(
  candidates: readonly Candidate[],
  c: Pick<Constraints, "interests">,
  required: ReadonlySet<string>,
): Candidate[] {
  if (c.interests.length === 0) return [...candidates];
  return candidates.filter(
    (p) =>
      NOT_VISITS.has(p.group) ||
      MEAL_CATEGORIES.has(p.category) ||
      mayVisit(p, c, required),
  );
}

/**
 * Visits a plan makes to places outside what the traveller enjoys and did not
 * ask for by name. A problem like any other: the plan is rejected and the
 * model told which to take out.
 */
export function offInterestVisits(
  plan: Plan,
  places: ReadonlyMap<string, Candidate>,
  c: Pick<Constraints, "interests" | "startDate">,
  required: ReadonlySet<string>,
): string[] {
  if (c.interests.length === 0) return [];
  return plan.days.flatMap((d) =>
    d.stops.flatMap((s) => {
      const p = places.get(s.placeId);
      if (s.kind !== "visit" || !p || mayVisit(p, c, required)) return [];
      return [
        `${addDays(c.startDate, d.day - 1)}: "${p.name}" is a ${p.category.replace(/_/g, " ")}, and the traveller chose only ${c.interests.join(" and ")}. Take it out; leave the time free rather than fill it with anything else`,
      ];
    }),
  );
}

/**
 * Places on the route with nothing of what the traveller enjoys to see: a day
 * there has meals and a walk, not visits, and is not a broken day.
 */
export function bareAreas(
  candidates: readonly Candidate[],
  places: readonly string[],
): Set<string> {
  return new Set(
    places.filter(
      (slug) =>
        !candidates.some(
          (p) =>
            p.areas.includes(slug) &&
            !NOT_VISITS.has(p.group) &&
            !MEAL_CATEGORIES.has(p.category),
        ),
    ),
  );
}
