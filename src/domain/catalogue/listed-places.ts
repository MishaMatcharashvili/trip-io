import { haversineM, inGeorgiaBbox, type LonLat } from "../geo.ts";
import { type Category, categoryGroups } from "./categories.ts";
import { FAR_M, NEAR_M, nameKey, nameSimilarity } from "./enrichment.ts";
import { georgianScript, romanise } from "./georgian.ts";
import { decodePlusCode, findPlusCode } from "./plus-code.ts";

// Places other websites list: a restaurant directory, a tour's stops. Only the
// facts are taken — what a place is called, how to reach it, where its page is —
// never their photographs, their prose or their visitors' words. Each is
// matched to the catalogue place it is, added where it can be put on the map
// and the catalogue lacks it, and otherwise kept unplaced.

export type ListedKind = "eatery" | "sight" | "lodging" | "service";

/** One place as a website lists it. */
export type ListedPlace = {
  /** The site, as a slug: with `sourceId`, what a re-read updates. */
  source: string;
  sourceId: string;
  kind: ListedKind;
  /** As the site writes it, usually in Georgian. */
  name: string;
  /** Its other spelling, usually Latin, where the site gives one. */
  nameAlt: string | null;
  phone: string | null;
  address: string | null;
  /** The town the site files it under, in Georgian. */
  city: string | null;
  /** Its page on the site. */
  url: string;
  /** Where the site itself pins it, when it does. */
  lonLat?: LonLat | null;
  /** What the site says it is, in the catalogue's terms. */
  category?: Category | null;
};

/** A website that lists places. The adapters are in src/infra. */
export type ListedSource = {
  source: string;
  read(): Promise<ListedPlace[]>;
};

/** A catalogue place a listing may turn out to be. */
export type KnownPlace = {
  id: string;
  name: string;
  nameKa: string | null;
  category: string;
  phones: readonly string[];
  address: string | null;
  lonLat: LonLat;
  /** The Georgian name of the municipality or city it lies in. */
  region: string | null;
};

export type Town = { nameKa: string; lonLat: LonLat };

export type Verdict =
  | { kind: "matched"; placeId: string; by: "phone" | "name" }
  /** Probably a known place, not surely: for a person to settle. */
  | { kind: "unsure"; placeId: string }
  /** Not in the catalogue, and the address says exactly where it is. */
  | { kind: "new"; lonLat: LonLat }
  /** Not in the catalogue, and nowhere to put it, or nothing to file it as. */
  | { kind: "unplaced" };

/** Alike enough when the telephone number already agrees. */
const PHONE_NAME = 0.5;
/** Alike enough on the name alone, in the same town: all but identical. */
const SAME_NAME = 0.95;
/** A number shared further than this from the site's pin is another branch's. */
const BRANCH_M = 5_000;

const categoriesFor: Record<ListedKind, ReadonlySet<string>> = {
  // A hotel's restaurant is often catalogued as the hotel.
  eatery: new Set(categoryGroups.food),
  sight: new Set([
    ...categoryGroups.heritage,
    ...categoryGroups.culture,
    ...categoryGroups.nature,
    "farmers_market",
    "winery",
  ]),
  lodging: new Set(categoryGroups.lodging),
  service: new Set(categoryGroups.services),
};

/** A Georgian number's nine significant digits, however it was written. */
export function phoneKey(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : null;
}

/** A town's name without its case ending: "გორი" and "გორის …" are one. */
const townStem = (name: string) =>
  name
    .replace(/\s*მუნიციპალიტეტი\s*$/, "")
    .trim()
    .replace(/(ის|ი|ა|ს)$/, "");

export const sameTown = (a: string, b: string) => townStem(a) === townStem(b);

/** A name without the town in it: "Amo, Signagi" is the "Amo" in Signagi. */
function withoutTown(name: string, town: string | null): string {
  if (!town) return name;
  const stem = nameKey(townStem(town));
  if (!stem) return name;
  const rest = nameKey(name)
    .split(" ")
    .filter((w) => !w.startsWith(stem));
  return rest.length > 0 ? rest.join(" ") : name;
}

function likeness(listed: ListedPlace, known: KnownPlace): number {
  const theirs = [listed.name, listed.nameAlt].filter((n): n is string =>
    Boolean(n),
  );
  const ours = [known.name, known.nameKa].filter((n): n is string =>
    Boolean(n),
  );
  return Math.max(
    0,
    ...theirs.flatMap((a) =>
      ours.map((b) =>
        nameSimilarity(
          withoutTown(a, listed.city),
          withoutTown(b, listed.city),
        ),
      ),
    ),
  );
}

/** The house numbers in a line of address; a postcode has four digits or more. */
const houseNumbers = (address: string | null) =>
  new Set(address?.match(/(?<![\p{L}\p{N}+])\d{1,3}(?!\p{N})/gu) ?? []);

/** Whether the two addresses give a house number in common. */
function sameHouse(a: string | null, b: string | null): boolean {
  const theirs = houseNumbers(b);
  return [...houseNumbers(a)].some((n) => theirs.has(n));
}

const ranked = (listed: ListedPlace, among: readonly KnownPlace[]) =>
  among
    .map((place) => ({ place, score: likeness(listed, place) }))
    .sort((a, b) => b.score - a.score);

/** Where a listing is: the site's own pin, or the plus code in its address. */
export function listedPoint(
  listed: ListedPlace,
  towns: readonly Town[],
): LonLat | null {
  if (listed.lonLat && inGeorgiaBbox(listed.lonLat)) return listed.lonLat;
  const code = listed.address ? findPlusCode(listed.address) : null;
  const city = listed.city;
  const town = city ? towns.find((t) => sameTown(city, t.nameKa)) : undefined;
  return code && town ? decodePlusCode(code, town.lonLat) : null;
}

/**
 * Which catalogue place a listing is. A wrong match puts one business's number
 * on another, so two things must agree: the telephone and either a likeness of
 * name or the house, or a name all but identical in the same town (or right where the address
 * says). A shared number under another name, or a name two places in town
 * carry, is left for a person. A listing the site pins itself is never left
 * off the map: it is a known place close to the pin, or a new one at it.
 */
export function judgeListing(
  listed: ListedPlace,
  known: readonly KnownPlace[],
  towns: readonly Town[],
): Verdict {
  const point = listedPoint(listed, towns);
  const pinned = listed.lonLat ? point : null;
  const phone = listed.phone ? phoneKey(listed.phone) : null;
  const sameNumber = phone
    ? ranked(
        listed,
        known.filter(
          (p) =>
            p.phones.some((n) => phoneKey(n) === phone) &&
            (!pinned || haversineM(pinned, p.lonLat) <= BRANCH_M),
        ),
      )
    : [];
  const kinds = categoriesFor[listed.kind];
  // A name spelled another way, at the same number in the same house. Only
  // between places of a kind: a hotel's number and door are its restaurant's too.
  const agreed =
    sameNumber.find((c) => c.score >= PHONE_NAME) ??
    sameNumber.find(
      (c) =>
        kinds.has(c.place.category) &&
        sameHouse(listed.address, c.place.address),
    );
  if (agreed) return { kind: "matched", placeId: agreed.place.id, by: "phone" };

  const kindred = known.filter((p) => kinds.has(p.category));
  if (point) {
    const [here] = ranked(
      listed,
      kindred.filter((p) => haversineM(point, p.lonLat) <= NEAR_M),
    );
    if (here && here.score >= 0.6) {
      return { kind: "matched", placeId: here.place.id, by: "name" };
    }
  }

  if (pinned) {
    // A namesake further off than this is another place.
    const [close] = ranked(
      listed,
      kindred.filter((p) => haversineM(pinned, p.lonLat) <= FAR_M),
    );
    if (close && close.score >= SAME_NAME) {
      return { kind: "matched", placeId: close.place.id, by: "name" };
    }
    return addable(listed, pinned);
  }

  const city = listed.city;
  const named = ranked(
    listed,
    city
      ? kindred.filter((p) => p.region && sameTown(city, p.region))
      : kindred,
  ).filter((c) => c.score >= SAME_NAME);
  if (named.length === 1) {
    return { kind: "matched", placeId: named[0].place.id, by: "name" };
  }

  const doubt = sameNumber[0] ?? named[0];
  if (doubt) return { kind: "unsure", placeId: doubt.place.id };
  return point ? addable(listed, point) : { kind: "unplaced" };
}

/** A place the catalogue lacks, unless it has no category to file it under. */
const addable = (listed: ListedPlace, lonLat: LonLat): Verdict =>
  listed.category === null ? { kind: "unplaced" } : { kind: "new", lonLat };

/** The names a listing is catalogued under: Latin to show, Georgian beside it. */
export function catalogueNames(listed: ListedPlace): {
  name: string;
  nameKa: string | null;
} {
  if (!georgianScript.test(listed.name)) {
    return { name: listed.name, nameKa: null };
  }
  return {
    name: listed.nameAlt?.trim() || romanise(listed.name),
    nameKa: listed.name,
  };
}
