import { listedPages, replaceTours } from "../dal/priority-tours.ts";
import {
  type PriorityTour,
  placeStops,
  type TourSource,
  type TourStop,
} from "../domain/catalogue/priority-tours.ts";

// Brings a website's tours into `priority_tour` and marks the places each goes
// by. Places come from the site's own listings, already matched to the
// catalogue (bll/listed-places.ts), so that import runs first. Nothing in the
// catalogue is added or changed here.

export type TourImportDeps = {
  listed: typeof listedPages;
  save: typeof replaceTours;
};

const live: TourImportDeps = { listed: listedPages, save: replaceTours };

export type MarkedTour = Omit<PriorityTour, "stops"> & {
  /** `placeId` is null for a page listed but not on the map. */
  stops: (TourStop & { placeId: string | null })[];
};

export async function importTours(
  source: TourSource,
  { write }: { write: boolean },
  deps: TourImportDeps = live,
): Promise<MarkedTour[]> {
  const tours = await source.read();
  const listed = await deps.listed(source.source);
  // With no listings every tour would be saved with its places forgotten.
  if (listed.size === 0) {
    throw new Error(
      `Nothing listed from ${source.source}: import places first`,
    );
  }
  const known = new Set(listed.keys());
  const marked = tours.map((tour) => ({
    ...tour,
    stops: placeStops(tour.stops, known).map((stop) => ({
      ...stop,
      placeId: listed.get(stop.pageId) ?? null,
    })),
  }));
  if (write) await deps.save(source.source, marked);
  return marked;
}
