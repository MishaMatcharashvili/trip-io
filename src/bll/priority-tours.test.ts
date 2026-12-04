import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { PriorityTour } from "../domain/catalogue/priority-tours.ts";
import { importTours, type TourImportDeps } from "./priority-tours.ts";

const walk: PriorityTour = {
  source: "guide",
  sourceId: "walk",
  kind: "route",
  name: "ბილიკი",
  nameAlt: "Walk",
  url: "https://example.test/ka/walk",
  urlAlt: null,
  region: "თბილისი",
  town: "თბილისი",
  categories: [],
  seasons: [],
  duration: { value: 4, unit: "hour" },
  distanceKm: 10,
  difficulty: "easy",
  languages: [],
  includes: [],
  excludes: [],
  equipment: [],
  distances: [],
  openingHours: [],
  price: null,
  phone: null,
  website: null,
  address: null,
  pins: [],
  rating: 5,
  reviewCount: 1,
  stops: [
    { pageId: "walk", role: "self" },
    { pageId: "region", role: "within" },
    { pageId: "monastery", role: "mentioned" },
  ],
};

const source = { source: "guide", read: async () => [walk] };

function fakes(listed: [string, string | null][]) {
  const saved: PriorityTour[] = [];
  const deps: TourImportDeps = {
    listed: async () => new Map(listed),
    save: async (_, tours) => {
      saved.push(...tours);
    },
  };
  return { deps, saved };
}

describe("importing tours", () => {
  test("marks the places the site's listings hold", async () => {
    const { deps, saved } = fakes([
      ["walk", null],
      ["monastery", "p1"],
    ]);
    const [tour] = await importTours(source, { write: true }, deps);
    assert.deepEqual(tour.stops, [
      { pageId: "walk", role: "self", placeId: null },
      { pageId: "monastery", role: "mentioned", placeId: "p1" },
    ]);
    assert.equal(saved.length, 1);
  });

  test("saves nothing on a dry run", async () => {
    const { deps, saved } = fakes([["monastery", "p1"]]);
    await importTours(source, { write: false }, deps);
    assert.equal(saved.length, 0);
  });

  test("refuses to run before the places are imported", async () => {
    const { deps, saved } = fakes([]);
    await assert.rejects(importTours(source, { write: true }, deps), /places/);
    assert.equal(saved.length, 0);
  });
});
