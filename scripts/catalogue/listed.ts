import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { importListed } from "../../src/bll/listed-places.ts";
import { georesto } from "../../src/infra/georesto.ts";
import { georgianTravelGuide } from "../../src/infra/georgian-travel-guide.ts";
import { legendTravel } from "../../src/infra/legend-travel.ts";
import { cachedReader, politeReader } from "../../src/infra/site-fetch.ts";

// Reads the places other websites list into the catalogue (docs/listed-places.md).
// A dry run unless --write: it reads the sites, judges every listing and leaves
// a report, and the database is only read.
//
//   pnpm catalogue:listed
//   pnpm catalogue:listed --source georesto --write
//
// Georgian Travel Guide is thousands of pages, hours to read: they are kept in
// data/listed/pages, and deleting that folder reads the site afresh.

const guide = () =>
  georgianTravelGuide(
    cachedReader(politeReader(), "data/listed/pages/georgiantravelguide"),
  );
const SOURCES = {
  georesto,
  legendtravel: legendTravel,
  georgiantravelguide: guide,
};

const { values: args } = parseArgs({
  options: {
    source: { type: "string", multiple: true },
    write: { type: "boolean", default: false },
  },
});

const wanted = args.source ?? Object.keys(SOURCES);
const unknown = wanted.filter((s) => !Object.hasOwn(SOURCES, s));
if (unknown.length > 0) {
  console.error(
    `No source ${unknown.join(", ")}. Have: ${Object.keys(SOURCES).join(", ")}`,
  );
  process.exit(2);
}

mkdirSync("data/listed", { recursive: true });
for (const name of wanted as (keyof typeof SOURCES)[]) {
  const judged = await importListed(SOURCES[name](), { write: args.write });
  const counts: Record<string, number> = {};
  for (const j of judged) counts[j.match] = (counts[j.match] ?? 0) + 1;
  const report = `data/listed/${name}.json`;
  writeFileSync(report, `${JSON.stringify(judged, null, 2)}\n`);
  console.log(
    `${name}: ${judged.length} listed`,
    counts,
    args.write ? "— saved" : "— dry run, nothing saved",
  );
  console.log(`  every listing and its verdict: ${report}`);
}
