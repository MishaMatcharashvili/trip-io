import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ListedRow } from "../dal/listed-places.ts";
import type { ListedPlace } from "../domain/catalogue/listed-places.ts";
import { type ImportDeps, importListed } from "./listed-places.ts";

const listed = (over: Partial<ListedPlace>): ListedPlace => ({
  source: "directory",
  sourceId: "1",
  kind: "eatery",
  name: "Kyoto",
  nameAlt: null,
  phone: "599112233",
  address: null,
  city: "რუსთავი",
  url: "https://example.test/r/1",
  ...over,
});

const places: ListedPlace[] = [
  listed({ sourceId: "doubt", name: "Elsewhere" }),
  listed({
    sourceId: "new",
    name: "Nobody Knows",
    phone: null,
    address: "HXCQ+QGJ",
  }),
  listed({ sourceId: "hand", name: "Settled", phone: null }),
];

function fakes() {
  const added: string[] = [];
  const saved: ListedRow[] = [];
  const deps: ImportDeps = {
    known: async () => [
      {
        id: "p1",
        name: "Ibis",
        nameKa: null,
        category: "hotel",
        phones: ["599112233"],
        address: null,
        lonLat: [45, 41.5],
        region: "რუსთავი",
      },
    ],
    towns: async () => [{ nameKa: "რუსთავი", lonLat: [45, 41.5] }],
    settled: async () => new Set(["hand"]),
    add: async (one) => {
      added.push(one.sourceId);
      return "p2";
    },
    save: async (rows) => {
      saved.push(...rows);
    },
  };
  return { deps, added, saved };
}

const source = { source: "directory", read: async () => places };

describe("importing a website's places", () => {
  test("a dry run judges and writes nothing", async () => {
    const { deps, added, saved } = fakes();
    const judged = await importListed(source, { write: false }, deps);
    assert.deepEqual(
      judged.map((j) => j.match),
      ["unsure", "added", "manual"],
    );
    assert.deepEqual([added, saved], [[], []]);
  });

  test("adds what is new, and stores no doubtful pairing", async () => {
    const { deps, added, saved } = fakes();
    const judged = await importListed(source, { write: true }, deps);
    assert.deepEqual(added, ["new"]);
    assert.deepEqual(
      saved.map((r) => [r.sourceId, r.placeId]),
      [
        ["doubt", null],
        ["new", "p2"],
        ["hand", null],
      ],
    );
    // The report still names the place to look at.
    assert.equal(judged[0].placeId, "p1");
  });

  test("a place listed twice is added once", async () => {
    const { deps, added, saved } = fakes();
    const twice = ["a", "b"].map((sourceId) =>
      listed({
        sourceId,
        name: "Nobody Knows",
        phone: null,
        lonLat: [45, 41.5],
      }),
    );
    await importListed(
      { source: "directory", read: async () => twice },
      { write: true },
      deps,
    );
    assert.deepEqual(added, ["a"]);
    assert.deepEqual(
      saved.map((r) => [r.match, r.placeId]),
      [
        ["added", "p2"],
        ["name", "p2"],
      ],
    );
  });
});
