import type { Category } from "./categories.ts";

// Heritage the source files as a museum. Georgia runs many of its fortresses,
// palaces and museum-reserves as museums, and Overture (and the guide sites)
// call them that: Gonio Fortress, Rabati Castle, the Dadiani Palaces. Filed so,
// a traveller who chose heritage never gets them and one who did not is handed
// them as museums. The name says what they are. A plain "… Museum" or "House
// Museum" stays a museum: it is a collection, not a building to walk round.
//
// And beds the source files as heritage: a hundred flats and apart-hotels in
// Batumi, Bakuriani and old Tbilisi are "historic sites" in Overture, and a
// traveller who chose heritage was sent to look round one. "Residence" and
// "villa" are left alone: palaces are called that too.

/** What a museum's name says it is, first match wins. English and transliterated Georgian. */
const BY_NAME: readonly [RegExp, Category][] = [
  [/\b(castle)\b/i, "castle"],
  [/\b(fortress|citadel|tsikhe)\b/i, "fort"],
  [
    /\b(palaces?|residence|museum-reserve|muzeum-nakrdzali|koshki)\b/i,
    "historic_site",
  ],
];

/** Collections housed in a palace, which are museums all the same. */
const COLLECTION = /\b(art palace|khelovnebis)\b/i;

/** What a historic site's name says it is when it is somewhere to sleep. */
const LODGING: readonly [RegExp, Category][] = [
  [/\b(apart[- ]?hotels?|hotels?|hostels?|sastumro)\b/i, "hotel"],
  [
    /\b(apart(ment|ament|amenti|mnent)?s?|apartamentebi|binebi|guest ?houses?|rooms?|studio)\b/i,
    "private_lodging",
  ],
];

/**
 * The category a place should be filed under: a museum whose name says it is
 * a castle, a fortress, a palace or a museum-reserve is that; a historic site
 * whose name says it is a flat or a hotel is lodging; anything else keeps its
 * category.
 */
export function refiledCategory(name: string, category: string): string {
  if (category === "historic_site") {
    return LODGING.find(([pattern]) => pattern.test(name))?.[1] ?? category;
  }
  if (category !== "museum" || COLLECTION.test(name)) return category;
  return BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ?? category;
}

/** The categories refiledCategory may change. */
export const REFILED_FROM = ["museum", "historic_site"] as const;
