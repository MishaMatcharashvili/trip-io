import { z } from "zod";
import type {
  ListedPlace,
  ListedSource,
} from "../domain/catalogue/listed-places.ts";
import { politeReader, type ReadPage, textOf } from "./site-fetch.ts";

// GeoResto's restaurant directory, behind the domain's ListedSource port. Its
// sitemap names a page per restaurant, and each page carries a schema.org
// `Restaurant` block. Only the name, number and address are read: the images
// and descriptions are theirs, and the coordinates are a placeholder (41.7,
// 44.8 for a restaurant in any town, read 2026-12-03). /api/ is closed to
// robots and is not asked.

const ORIGIN = "https://georesto.ge";
const SOURCE = "georesto";
const PAGE = /<loc>\s*(https:\/\/georesto\.ge\/r\/([A-Za-z0-9_-]+))\s*<\/loc>/g;
const LD =
  /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

const optional = z.string().nullish();
const restaurant = z.object({
  "@type": z.literal("Restaurant"),
  name: z.string().min(1),
  alternateName: z.union([z.string(), z.array(z.string())]).nullish(),
  telephone: optional,
  address: z
    .object({ streetAddress: optional, addressLocality: optional })
    .nullish(),
});

const clean = (value: string | null | undefined) =>
  value ? textOf(value) || null : null;

/** The restaurant a page describes, or null when it describes none. */
export function parseRestaurant(
  html: string,
  { id, url }: { id: string; url: string },
): ListedPlace | null {
  for (const [, block] of html.matchAll(LD)) {
    let data: unknown;
    try {
      data = JSON.parse(block);
    } catch {
      continue;
    }
    const graph = (data as { "@graph"?: unknown })?.["@graph"] ?? data;
    for (const node of Array.isArray(graph) ? graph : [graph]) {
      const found = restaurant.safeParse(node);
      if (!found.success) continue;
      const r = found.data;
      const name = textOf(r.name);
      const alt = clean([r.alternateName].flat()[0]);
      return {
        source: SOURCE,
        sourceId: id,
        kind: "eatery",
        name,
        nameAlt: alt === name ? null : alt,
        phone: clean(r.telephone),
        address: clean(r.address?.streetAddress),
        city: clean(r.address?.addressLocality),
        url,
      };
    }
  }
  return null;
}

export const restaurantPages = (sitemap: string) =>
  [...sitemap.matchAll(PAGE)].map(([, url, id]) => ({ id, url }));

export function georesto(read: ReadPage = politeReader()): ListedSource {
  return {
    source: SOURCE,
    async read() {
      const pages = restaurantPages(await read(`${ORIGIN}/sitemap.xml`));
      if (pages.length === 0) throw new Error("GeoResto lists no restaurants");
      const places: ListedPlace[] = [];
      for (const page of pages) {
        const place = parseRestaurant(await read(page.url), page);
        if (place) places.push(place);
      }
      return places;
    },
  };
}
