import {
  addListedPlace,
  knownPlaces,
  type ListedRow,
  saveListed,
  settledByHand,
  towns,
} from "../dal/listed-places.ts";
import {
  catalogueNames,
  judgeListing,
  type ListedPlace,
  type ListedSource,
} from "../domain/catalogue/listed-places.ts";

// Brings a website's list of places into the catalogue: each is matched to the
// place it is, added when it is new and its address says where, and kept
// unplaced otherwise. Nothing already in the catalogue is changed: what the
// site says lives beside it, in listed_place.

export type ImportDeps = {
  known: typeof knownPlaces;
  towns: typeof towns;
  settled: typeof settledByHand;
  add: typeof addListedPlace;
  save: typeof saveListed;
};

const live: ImportDeps = {
  known: knownPlaces,
  towns,
  settled: settledByHand,
  add: addListedPlace,
  save: saveListed,
};

export type Judged = ListedPlace & {
  match: ListedRow["match"];
  /** The catalogue place: the match, or the one a person should look at. */
  placeId: string | null;
};

export async function importListed(
  source: ListedSource,
  { write }: { write: boolean },
  deps: ImportDeps = live,
): Promise<Judged[]> {
  const listed = await source.read();
  const [known, places, byHand] = await Promise.all([
    deps.known(),
    deps.towns(),
    deps.settled(source.source),
  ]);

  const judged: Judged[] = [];
  const rows: ListedRow[] = [];
  for (const one of listed) {
    // A person's answer is not asked again, and nothing is added over it.
    if (byHand.has(one.sourceId)) {
      judged.push({ ...one, match: "manual", placeId: null });
      rows.push({ ...one, match: "manual", placeId: null });
      continue;
    }
    const verdict = judgeListing(one, known, places);
    let match: ListedRow["match"];
    let placeId: string | null = null;
    switch (verdict.kind) {
      case "matched":
        [match, placeId] = [verdict.by, verdict.placeId];
        break;
      case "unsure":
        [match, placeId] = ["unsure", verdict.placeId];
        break;
      case "new":
        match = "added";
        if (write) {
          placeId = await deps.add(
            one,
            catalogueNames(one),
            "restaurant",
            verdict.lonLat,
          );
        }
        break;
      case "unplaced":
        match = "unplaced";
    }
    judged.push({ ...one, match, placeId });
    // A doubtful pairing is reported, not stored: the place page would show it.
    rows.push({ ...one, match, placeId: match === "unsure" ? null : placeId });
  }
  if (write) await deps.save(rows);
  return judged;
}
