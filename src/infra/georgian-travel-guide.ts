import type { Category } from "../domain/catalogue/categories.ts";
import type {
  ListedKind,
  ListedPlace,
  ListedSource,
} from "../domain/catalogue/listed-places.ts";
import type { LonLat } from "../domain/geo.ts";
import { politeReader, type ReadPage, textOf } from "./site-fetch.ts";

// Georgian Travel Guide's places, behind the domain's ListedSource port: every
// page in the Georgian sitemap that describes one place with a pin. Only the
// facts are read — name, pin, address, telephone, the site's category — never
// its descriptions, pictures or reviews. Its towns and regions, its tours and
// its guides are not places, and are passed over.

export const ORIGIN = "https://georgiantravelguide.com";
export const SOURCE = "georgiantravelguide";
export const SITEMAP = `${ORIGIN}/sitemaps/sitemap_ka.xml`;
const PLACE_URL = /^https:\/\/georgiantravelguide\.com\/ka\/([^/?#]+)$/;
const PLACE_TYPES = new Set(["TouristAttraction", "Hotel", "Restaurant"]);

export type SitePage = { url: string; slug: string; english: string | null };

export function placePages(sitemap: string): SitePage[] {
  return [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].flatMap(
    ([, entry]) => {
      const url = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
      const slug = url?.match(PLACE_URL)?.[1];
      if (!url || !slug) return [];
      const english = entry.match(/hreflang="en" href="([^"]+)"/)?.[1] ?? null;
      return [{ url, slug, english }];
    },
  );
}

// The site's category ids, the most telling first: a page often carries several.
const CATEGORIES: readonly (readonly [number, Category])[] = [
  [123, "gas_station"],
  [81, "winery"],
  [21, "cafe"],
  [38, "bar"],
  [36, "restaurant"],
  [43, "hotel"],
  [44, "bed_and_breakfast"],
  [45, "private_lodging"],
  [46, "private_lodging"],
  [47, "lodging"],
  [48, "lodging"],
  [50, "campground"],
  // "Food place": less telling than what else the page may call itself.
  [27, "restaurant"],
  [13, "museum"],
  [62, "theatre_venue"],
  [56, "sculpture_statue"],
  [12, "christian_place_of_worship"],
  [11, "fort"],
  [5, "waterfall"],
  [8, "lake"],
  [57, "lake"],
  [75, "national_park"],
  [74, "nature_reserve"],
  [49, "nature_reserve"],
  [58, "nature_reserve"],
  [14, "nature_reserve"],
  [76, "nature_reserve"],
  [10, "nature_reserve"],
  [2, "mountain"],
  [39, "mountain"],
  [59, "mountain"],
  [3, "mountain"],
  [16, "park"],
  [72, "historic_site"],
  [51, "historic_site"],
  [25, "historic_site"],
  [85, "historic_site"],
  // Walks, rides and drives: pinned where they start.
  [115, "recreational_trail_or_path"],
  [131, "recreational_trail_or_path"],
  [132, "recreational_trail_or_path"],
  [117, "recreational_trail_or_path"],
  [133, "recreational_trail_or_path"],
  [116, "recreational_trail_or_path"],
  [118, "recreational_trail_or_path"],
  [120, "recreational_trail_or_path"],
  [134, "recreational_trail_or_path"],
  [114, "recreational_trail_or_path"],
  [7, "resort"],
  [17, "nature_reserve"],
];

/** Towns, villages and regions: areas, not places. */
const AREAS = new Set([1, 6, 26, 54, 71, 73, 79, 80, 121]);

const kindOf = (category: Category | null): ListedKind => {
  switch (category) {
    case "restaurant":
    case "cafe":
    case "bar":
      return "eatery";
    case "hotel":
    case "bed_and_breakfast":
    case "private_lodging":
    case "lodging":
    case "campground":
    case "resort":
      return "lodging";
    case "gas_station":
      return "service";
    default:
      return "sight";
  }
};

export type Node = {
  "@type"?: string;
  name?: string;
  telephone?: string;
  geo?: { latitude?: number; longitude?: number };
  address?: { streetAddress?: string };
  aggregateRating?: { ratingValue?: number; reviewCount?: number };
  itemListElement?: { position: number; name: string; item?: string }[];
};

export function nodes(html: string): Node[] {
  return [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].flatMap(([, json]) => {
    try {
      const read = JSON.parse(json);
      return (read["@graph"] ?? [read]) as Node[];
    } catch {
      return [];
    }
  });
}

export type PageFacts = {
  name: string;
  lonLat: LonLat;
  address: string | null;
  phone: string | null;
  /** The town or municipality the page is filed under, in its language. */
  town: string | null;
  /** Null when the catalogue has no such kind of place: a shop, say. */
  category: Category | null;
};

/** One page's facts, or null when it is not about a single pinned place. */
export function parsePage(html: string): PageFacts | null {
  const all = nodes(html);
  const place = all.find((n) => PLACE_TYPES.has(n["@type"] ?? ""));
  const lat = place?.geo?.latitude;
  const lon = place?.geo?.longitude;
  if (!place?.name || typeof lat !== "number" || typeof lon !== "number") {
    return null;
  }
  const tags = html.match(/<div class="categories">([\s\S]*?)<\/div>/)?.[1];
  const ids = new Set(
    [...(tags ?? "").matchAll(/categories=(\d+)/g)].map(([, id]) => Number(id)),
  );
  if (ids.size > 0 && [...ids].every((id) => AREAS.has(id))) return null;
  const known = CATEGORIES.filter(([id]) => ids.has(id)).map(([, c]) => c);
  // What the page calls itself a hotel is one, whatever else it is tagged.
  const category =
    place["@type"] === "Hotel"
      ? (known.find((c) => kindOf(c) === "lodging") ?? "hotel")
      : (known[0] ?? null);

  // Home, section, region, [municipality,] this page.
  const crumbs = all.find((n) => n["@type"] === "BreadcrumbList");
  const trail = crumbs?.itemListElement?.map((c) => c.name) ?? [];
  const town = trail.length >= 4 ? textOf(trail[trail.length - 2]) : null;
  const phone =
    place.telephone ??
    html.match(/data-prefix="tel"[^>]*data-value="([^"]*)"/)?.[1];
  const address = textOf(place.address?.streetAddress ?? "");
  let name = textOf(place.name);
  // "Khedi Restaurant, Tbilisi": the town is said already.
  if (town && name.endsWith(`, ${town}`))
    name = name.slice(0, -town.length - 2);
  return {
    name,
    lonLat: [lon, lat],
    address: address || null,
    phone: phone?.trim() || null,
    town,
    category,
  };
}

/** A page the sitemap names and the site no longer has is passed over. */
export async function readIfThere(read: ReadPage, url: string) {
  try {
    return await read(url);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("404 ")) return null;
    throw error;
  }
}

export function georgianTravelGuide(
  read: ReadPage = politeReader(),
): ListedSource {
  return {
    source: SOURCE,
    async read() {
      const pages = placePages(await read(SITEMAP));
      if (pages.length === 0)
        throw new Error("Georgian Travel Guide lists nothing");
      const places: ListedPlace[] = [];
      for (const { url, slug, english } of pages) {
        const html = await readIfThere(read, url);
        const facts = html ? parsePage(html) : null;
        if (!facts) continue;
        const other = english ? await readIfThere(read, english) : null;
        const latin = other ? parsePage(other)?.name : null;
        places.push({
          source: SOURCE,
          sourceId: slug,
          kind: kindOf(facts.category),
          name: facts.name,
          nameAlt: latin && latin !== facts.name ? latin : null,
          phone: facts.phone,
          address: facts.address,
          city: facts.town,
          url,
          lonLat: facts.lonLat,
          category: facts.category,
        });
      }
      return places;
    },
  };
}
