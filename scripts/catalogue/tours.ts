import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { importTours } from "../../src/bll/priority-tours.ts";
import { georgianTravelGuideTours } from "../../src/infra/georgian-travel-guide-tours.ts";
import { cachedReader, politeReader } from "../../src/infra/site-fetch.ts";

// Reads Georgian Travel Guide's tours and routes into priority_tour
// (docs/priority-tours.md). A dry run unless --write: the site is read, a
// report is left, and the database is only read.
//
//   pnpm catalogue:tours
//   pnpm catalogue:tours --write
//
// Pages are shared with catalogue:listed, in data/listed/pages.

const { values: args } = parseArgs({
  options: { write: { type: "boolean", default: false } },
});

const guide = georgianTravelGuideTours(
  cachedReader(politeReader(), "data/listed/pages/georgiantravelguide"),
);
const tours = await importTours(guide, { write: args.write });

mkdirSync("data/listed", { recursive: true });
const report = "data/listed/tours.json";
writeFileSync(report, `${JSON.stringify(tours, null, 2)}\n`);

const count = (of: (t: (typeof tours)[number]) => boolean) =>
  tours.filter(of).length;
const marked = tours.flatMap((t) => t.stops.flatMap((s) => s.placeId ?? []));
console.log(
  `${tours.length} tours`,
  {
    tour: count((t) => t.kind === "tour"),
    route: count((t) => t.kind === "route"),
    tbilisi: count((t) => t.region === "თბილისი"),
    pinned: count((t) => t.pins.length > 0),
    withAPlace: count((t) => t.stops.some((s) => s.placeId)),
    stopsOnAPlace: marked.length,
    places: new Set(marked).size,
    nowhere: count((t) => !t.pins.length && !t.stops.some((s) => s.placeId)),
  },
  args.write ? "— saved" : "— dry run, nothing saved",
);
console.log(`  every tour and its places: ${report}`);
