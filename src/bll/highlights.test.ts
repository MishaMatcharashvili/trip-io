import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { HighlightRow } from "../dal/places.ts";
import type { Constraints } from "../domain/trip/generate/constraints.ts";
import { initialState } from "../domain/trip/generate/intake.ts";
import type { Candidate } from "../domain/trip/generate/plan.ts";
import { highlightsFor } from "./highlights.ts";

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (
  n: number,
  name: string,
  category: string,
  listedBy = 0,
): HighlightRow => ({
  id: id(n),
  name,
  category,
  curated: false,
  listedBy,
  tours: 0,
});
const rated = (n: number, name: string, category: string): Candidate => ({
  id: id(n),
  name,
  category,
  group: "heritage",
  tier: "verified",
  lonLat: [44.8, 41.7],
  openingHours: null,
  outdoor: true,
  area: "tbilisi",
  areas: ["tbilisi"],
  rating: { value: 4.7, count: 9000, rank: { rank: 1, of: 400 } },
});

const trip = (over: Partial<Constraints> = {}): Constraints => ({
  ...initialState("2026-12-05").constraints,
  places: ["tbilisi"],
  days: 2,
  interests: ["heritage"],
  ...over,
});

const deps = {
  find: async () => [
    row(1, "Sioni Cathedral", "christian_place_of_worship", 2),
    row(2, "Small chapel", "christian_place_of_worship"),
  ],
  rated: async () => [
    rated(3, "Narikala", "fort"),
    rated(4, "Georgian National Museum", "museum"),
  ],
  count: async () => 1,
  now: () => new Date("2026-12-05T10:00:00Z"),
};

describe("highlightsFor", () => {
  test("the rated and the listed together, best known first, nothing they did not choose", async () => {
    const result = await highlightsFor("u", trip(), deps);
    assert.ok(result.ok);
    const [tbilisi] = result.places;
    assert.equal(tbilisi.place, "tbilisi");
    assert.equal(tbilisi.count, 4);
    assert.deepEqual(
      tbilisi.pool.map((h) => h.name),
      ["Narikala", "Sioni Cathedral", "Small chapel"],
    );
    assert.equal(tbilisi.pool[0].rating?.count, 9000);
  });

  test("without ratings the guides still order them", async () => {
    const result = await highlightsFor("u", trip(), {
      ...deps,
      rated: async () => {
        throw new Error("down");
      },
    });
    assert.ok(result.ok);
    assert.deepEqual(
      result.places[0].pool.map((h) => h.name),
      ["Sioni Cathedral", "Small chapel"],
    );
  });

  test("too many asks in a minute", async () => {
    const result = await highlightsFor("u", trip(), {
      ...deps,
      count: async () => 99,
    });
    assert.deepEqual(result, { ok: false, reason: "rate-limited" });
  });
});
