import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { categoryGroup } from "../../catalogue/categories.ts";
import {
  bareAreas,
  mayVisit,
  offInterestVisits,
  plannableCategories,
  withinInterests,
} from "./interests.ts";
import type { Candidate, Plan } from "./plan.ts";

let n = 0;
const place = (
  name: string,
  category: string,
  area = "tbilisi",
): Candidate => ({
  id: `40000000-0000-4000-8000-${(++n).toString(16).padStart(12, "0")}`,
  name,
  category,
  group: categoryGroup[category as keyof typeof categoryGroup],
  tier: "verified",
  lonLat: [44.8, 41.7],
  openingHours: null,
  outdoor: false,
  area,
  areas: [area],
});

const museum = place("Georgian National Museum", "museum");
const church = place("Sioni Cathedral", "christian_place_of_worship");
const fortress = place("Narikala", "fort");
const winery = place("Wine Gallery", "winery");
const restaurant = place("Barbarestan", "restaurant");
const hotel = place("Rooms", "hotel");
const park = place("Vake Park", "park");
const all = [museum, church, fortress, winery, restaurant, hotel, park];

const heritage = { interests: ["heritage" as const] };
const none = new Set<string>();

describe("mayVisit", () => {
  test("a museum is not for a traveller who chose heritage", () => {
    assert.equal(mayVisit(museum, heritage, none), false);
    assert.equal(mayVisit(church, heritage, none), true);
    assert.equal(mayVisit(fortress, heritage, none), true);
  });

  test("a sight asked for by name goes beyond the interests", () => {
    assert.equal(mayVisit(museum, heritage, new Set([museum.id])), true);
  });

  test("with nothing chosen, everything may be seen", () => {
    assert.equal(mayVisit(museum, { interests: [] }, none), true);
  });
});

describe("withinInterests", () => {
  test("keeps what they enjoy, and where to eat and sleep", () => {
    const kept = withinInterests(all, heritage, none).map((p) => p.name);
    assert.deepEqual(kept, [
      "Sioni Cathedral",
      "Narikala",
      "Barbarestan",
      "Rooms",
    ]);
  });

  test("a winery is a visit for food, and nothing otherwise", () => {
    const food = withinInterests(all, { interests: ["food"] }, none);
    assert.ok(food.includes(winery));
    assert.ok(!withinInterests(all, heritage, none).includes(winery));
  });

  test("keeps a must-see of another kind", () => {
    const kept = withinInterests(all, heritage, new Set([museum.id]));
    assert.ok(kept.includes(museum));
  });

  test("keeps everything when nothing was chosen", () => {
    assert.equal(
      withinInterests(all, { interests: [] }, none).length,
      all.length,
    );
  });
});

test("plannableCategories asks for meals and beds, and no museum, for heritage", () => {
  const categories = plannableCategories(["heritage"]) ?? [];
  assert.ok(categories.includes("fort"));
  assert.ok(categories.includes("restaurant"));
  assert.ok(categories.includes("hotel"));
  assert.ok(!categories.includes("museum"));
  assert.ok(!categories.includes("winery"));
  assert.equal(plannableCategories([]), null);
});

describe("offInterestVisits", () => {
  const places = new Map(all.map((p) => [p.id, p]));
  const plan: Plan = {
    days: [
      {
        day: 1,
        theme: "Old town",
        stayId: hotel.id,
        stops: [
          {
            placeId: church.id,
            slot: "morning",
            kind: "visit",
            durationMin: 60,
          },
          {
            placeId: museum.id,
            slot: "afternoon",
            kind: "visit",
            durationMin: 90,
          },
          {
            placeId: restaurant.id,
            slot: "evening",
            kind: "meal",
            durationMin: 90,
          },
        ],
      },
    ],
  };
  const c = { ...heritage, startDate: "2026-09-16" };

  test("names a museum visited by a traveller who chose heritage", () => {
    const problems = offInterestVisits(plan, places, c, none);
    assert.equal(problems.length, 1);
    assert.match(
      problems[0],
      /^2026-09-16: "Georgian National Museum" is a museum/,
    );
  });

  test("lets a must-see and a meal be", () => {
    assert.deepEqual(
      offInterestVisits(plan, places, c, new Set([museum.id])),
      [],
    );
  });
});

test("bareAreas: a place with only meals and beds of what they enjoy", () => {
  const kazbegi = [
    place("Café", "cafe", "kazbegi"),
    place("Rooms", "hotel", "kazbegi"),
  ];
  const kept = [...withinInterests(all, heritage, none), ...kazbegi];
  assert.deepEqual([...bareAreas(kept, ["tbilisi", "kazbegi"])], ["kazbegi"]);
});
