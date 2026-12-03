import type {
  ListedPlace,
  ListedSource,
} from "../domain/catalogue/listed-places.ts";
import { politeReader, type ReadPage, textOf } from "./site-fetch.ts";

// Legend Travel's day trips from the cities of Georgia, behind the domain's
// ListedSource port. Each tour's page lists its stops by name. Only the names
// are read: the descriptions and pictures are theirs, and the pages give no
// position, number or address for a stop.

const ORIGIN = "https://ka.legendtravel.ge";
const SOURCE = "legendtravel";
const INDEX = `${ORIGIN}/daytrip-georgia`;
const TOUR =
  /href=["'](?:https:\/\/ka\.legendtravel\.ge)?\/(excursion[a-z0-9-]+)["']/g;
const LIST = /<ul class=["']itin-list["']>([\s\S]*?)<\/ul>/g;
const STOP = /<li>[\s\S]*?<b>([\s\S]*?)<\/b>/g;

export const tourPages = (index: string) => [
  ...new Set([...index.matchAll(TOUR)].map(([, slug]) => `${ORIGIN}/${slug}`)),
];

/** The stops' names, without the punctuation that led into a description. */
export function parseStops(html: string): string[] {
  return [...html.matchAll(LIST)].flatMap(([, list]) =>
    [...list.matchAll(STOP)]
      .map(([, name]) => textOf(name).replace(/[\s,.:;–—-]+$/, ""))
      .filter(Boolean),
  );
}

export function legendTravel(read: ReadPage = politeReader()): ListedSource {
  return {
    source: SOURCE,
    async read() {
      const tours = tourPages(await read(INDEX));
      if (tours.length === 0) throw new Error("Legend Travel lists no tours");
      // A sight several tours pass is one listing, under the first of them.
      const stops = new Map<string, ListedPlace>();
      for (const url of tours) {
        for (const name of parseStops(await read(url))) {
          if (stops.has(name)) continue;
          stops.set(name, {
            source: SOURCE,
            sourceId: name,
            kind: "sight",
            name,
            nameAlt: null,
            phone: null,
            address: null,
            city: null,
            url,
          });
        }
      }
      return [...stops.values()];
    },
  };
}
