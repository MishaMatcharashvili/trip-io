import type {
  PriorityTour,
  TourDifficulty,
  TourDuration,
  TourKind,
  TourSource,
  TourStop,
} from "../domain/catalogue/priority-tours.ts";
import { inGeorgiaBbox, type LonLat } from "../domain/geo.ts";
import {
  type Node,
  nodes,
  ORIGIN,
  placePages,
  readIfThere,
  SITEMAP,
  SOURCE,
} from "./georgian-travel-guide.ts";
import { politeReader, type ReadPage, textOf } from "./site-fetch.ts";

// Georgian Travel Guide's tours and walking routes, behind the domain's
// TourSource port. Only the facts are read — what a tour takes, what it costs,
// who runs it, where it goes — never its descriptions, pictures, reviews or the
// people it credits. The links in a description are followed for the places
// they name, and the words around them are left behind.

const SECTIONS: Record<string, TourKind> = {
  [`${ORIGIN}/ka/tours`]: "tour",
  [`${ORIGIN}/ka/routes`]: "route",
};

const UNITS: Record<string, TourDuration["unit"]> = {
  წუთი: "minute",
  საათი: "hour",
  დღე: "day",
};

const DIFFICULTIES: Record<string, TourDifficulty> = {
  მარტივი: "easy",
  საშუალო: "moderate",
  რთული: "hard",
};

/** The slug of one of the site's own pages, in any of its languages. */
const PAGE_LINK =
  /^https?:\/\/(?:www\.)?georgiantravelguide\.com\/(?:ka|en|ru)\/(?:destinations\/)?([^"?#/]+)\/?(?:[?#]|$)/;

const slugOf = (url: string | undefined) => url?.match(PAGE_LINK)?.[1] ?? null;

/** The markup from `start` up to whichever of `ends` comes first. */
function between(html: string, start: string, ends: string[]): string {
  const from = html.indexOf(start);
  if (from < 0) return "";
  const stops = ends
    .map((end) => html.indexOf(end, from + start.length))
    .filter((at) => at >= 0);
  return html.slice(from, stops.length ? Math.min(...stops) : undefined);
}

const labelled = (details: string, label: string) =>
  textOf(
    details.match(
      new RegExp(`${label}:\\s*<strong>([\\s\\S]*?)</strong>`),
    )?.[1] ?? "",
  );

/** One detail's markup: from its icon to the next detail's. */
function detail(details: string, icon: string): string {
  const from = details.search(new RegExp(`class="icon-${icon}[" ]`));
  if (from < 0) return "";
  const rest = details.slice(from + 1);
  // The arrow that folds a detail open is part of it, not the next one.
  const next = rest.search(/class="icon-(?!arrow-down)/);
  return next < 0 ? rest : rest.slice(0, next);
}

/** The lines folded away under one of the detail icons. */
const listUnder = (details: string, icon: string) =>
  [...detail(details, icon).matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
    .map(([, line]) => textOf(line))
    .filter(Boolean);

function durationOf(text: string): TourDuration | null {
  const [, count, word] = text.match(/^(\d+)\s*(\S+)$/) ?? [];
  const unit = UNITS[word];
  return unit ? { value: Number(count), unit } : null;
}

function distanceOf(text: string): number | null {
  const km = text.match(/^(\d+(?:[.,]\d+)?)\s*კმ$/)?.[1];
  return km ? Number(km.replace(",", ".")) : null;
}

const PAIR = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;

function pinOf(text: string): LonLat | null {
  const [, lat, lon] = text.match(PAIR) ?? [];
  if (!lat || !lon) return null;
  const point: LonLat = [Number(lon), Number(lat)];
  return inGeorgiaBbox(point) ? point : null;
}

/**
 * Where the tour is: an address with its pins folded under it, a pair of
 * numbers standing as the address, or a count ("2 Locations") over several.
 */
function locationOf(details: string) {
  const block = detail(details, "location");
  const line = textOf(
    block.match(/<div class="content">([\s\S]*?)<\/div>/)?.[1] ?? "",
  );
  const pins = [line, ...listUnder(details, "location")]
    .map(pinOf)
    .filter((pin): pin is LonLat => pin !== null);
  const words = PAIR.test(line) || /^\d+ Locations$/.test(line) ? "" : line;
  return { address: words || null, pins };
}

/** Several languages are folded away; a single one stands in the line. */
function languagesOf(details: string): string[] {
  const one = labelled(detail(details, "language"), "ენა");
  return one ? [one] : listUnder(details, "language");
}

function websiteOf(details: string): string | null {
  const link = details.match(/<a\s[^>]*data-prop="destination-website"[^>]*>/);
  return link?.[0].match(/href="([^"]+)"/)?.[1] ?? null;
}

/** Everything a page says of where the tour goes, as pages of the same site. */
function stopsOf(html: string, own: string, trail: string[]): TourStop[] {
  // Home and the section lead the trail; the page itself ends it.
  const within = trail.slice(2, -1);
  const prose = between(html, '<div class="editor-text">', ["<section"]);
  const mentioned = [...prose.matchAll(/href="([^"]+)"/g)].map(([, url]) =>
    slugOf(url),
  );
  const others = (slugs: (string | null)[], role: TourStop["role"]) =>
    slugs.flatMap((pageId) =>
      pageId && pageId !== own ? [{ pageId, role }] : [],
    );
  return [
    { pageId: own, role: "self" },
    ...others(within.map(slugOf), "within"),
    ...others(mentioned, "mentioned"),
  ];
}

export type TourFacts = Omit<
  PriorityTour,
  "source" | "sourceId" | "url" | "urlAlt" | "nameAlt"
>;

/** The thing a page is about, in whichever of the site's languages. */
const subject = (all: Node[]) =>
  all.find(
    (n) => n["@type"] === "Product" || n["@type"] === "TouristAttraction",
  );

const nameOf = (html: string) =>
  textOf(subject(nodes(html))?.name ?? "") || null;

/** One page's facts, or null when it is not a tour or a route. */
export function parseTour(html: string, slug: string): TourFacts | null {
  const all = nodes(html);
  const crumbs = all.find((n) => n["@type"] === "BreadcrumbList");
  const trail = crumbs?.itemListElement?.map((c) => c.item ?? "") ?? [];
  const kind = SECTIONS[trail[1]];
  const node = subject(all);
  if (!kind || !node?.name) return null;

  const tags = between(html, '<div class="categories">', ["</div>"]);
  const where = textOf(
    between(html, '<div class="location">', ["<span>(", "</a>"]),
  );
  const [region, town] = where.split(",").map((part) => part.trim());
  const season = html.match(
    /<div class="best-time-to-visit">[\s\S]*?<strong>([\s\S]*?)<\/strong>/,
  )?.[1];
  // The block ends where the guides for hire, the map or the prices begin.
  const details = between(html, '<div class="technical-details">', [
    '<section class="destination-guides"',
    'class="tours-banner"',
    "<section",
  ]).replace(/<svg[\s\S]*?<\/svg>/g, "");
  const price = textOf(
    between(html, '<div class="pricing-text-editor">', ["</section>"]),
  );
  const phone = details.match(
    /data-prefix="tel"[^>]*data-value="([^"]*)"/,
  )?.[1];

  return {
    kind,
    name: textOf(node.name),
    region: region || null,
    town: town || null,
    categories: [...tags.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map(([, tag]) =>
      textOf(tag),
    ),
    seasons: textOf(season ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    duration: durationOf(labelled(details, "ხანგრძლივობა")),
    distanceKm: distanceOf(labelled(details, "ჯამური მანძილი")),
    difficulty: DIFFICULTIES[labelled(details, "სირთულე")] ?? null,
    languages: languagesOf(details),
    includes: listUnder(details, "includes"),
    excludes: listUnder(details, "excludes"),
    equipment: listUnder(details, "equipment"),
    distances: listUnder(details, "map-signs").flatMap((line) => {
      const [, km, from] = line.match(/^(\d+(?:\.\d+)?)\s*კმ\s*(.+)$/) ?? [];
      return km ? [{ km: Number(km), from }] : [];
    }),
    openingHours: [
      ...details.matchAll(
        /<span\s+class="week-day">([^<]+?):?<\/span>([^<]*)/g,
      ),
    ].map(([, day, hours]) => ({ day: textOf(day), hours: textOf(hours) })),
    price: /[\p{L}\p{N}]/u.test(price) ? price : null,
    phone: phone?.trim() || null,
    website: websiteOf(details),
    ...locationOf(details),
    rating: node.aggregateRating?.ratingValue ?? null,
    reviewCount: node.aggregateRating?.reviewCount ?? 0,
    stops: stopsOf(html, slug, trail),
  };
}

export function georgianTravelGuideTours(
  read: ReadPage = politeReader(),
): TourSource {
  return {
    source: SOURCE,
    async read() {
      const pages = placePages(await read(SITEMAP));
      const tours: PriorityTour[] = [];
      for (const { url, slug, english } of pages) {
        const html = await readIfThere(read, url);
        const facts = html ? parseTour(html, slug) : null;
        if (!facts) continue;
        const other = english ? await readIfThere(read, english) : null;
        const latin = other ? nameOf(other) : null;
        tours.push({
          source: SOURCE,
          sourceId: slug,
          url,
          urlAlt: latin ? english : null,
          nameAlt: latin && latin !== facts.name ? latin : null,
          ...facts,
        });
      }
      if (tours.length === 0)
        throw new Error("Georgian Travel Guide shows no tours");
      return tours;
    },
  };
}
