import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Constraints } from "../domain/trip/generate/constraints.ts";
import type {
  Highlight,
  PlaceHighlights,
} from "../domain/trip/generate/highlights.ts";
import { initialState } from "../domain/trip/generate/intake.ts";
import {
  canShuffle,
  dealt,
  picksKey,
  removed,
  showing,
  shuffled,
  withPicks,
} from "./highlight-model.ts";

let n = 0;
const sight = (
  name: string,
  interest: Highlight["interest"],
  score: number,
): Highlight => ({
  id: `70000000-0000-4000-8000-${(++n).toString(16).padStart(12, "0")}`,
  name,
  category: interest === "heritage" ? "fort" : "park",
  place: "tbilisi",
  interest,
  score,
});

const narikala = sight("Narikala", "heritage", 9);
const sameba = sight("Sameba", "heritage", 8);
const sioni = sight("Sioni", "heritage", 7);
const garden = sight("Botanical Garden", "nature", 6);
const tbilisi: PlaceHighlights = {
  place: "tbilisi",
  count: 2,
  pool: [narikala, sameba, sioni, garden],
};

const trip: Constraints = {
  ...initialState("2026-12-05").constraints,
  places: ["tbilisi"],
  interests: ["heritage", "nature"],
};
const key = picksKey(trip);
const names = (p: ReturnType<typeof dealt>) =>
  showing(p, "tbilisi").map((s) => s.name);

describe("the cards", () => {
  test("deal the best known of each interest", () => {
    assert.deepEqual(names(dealt(key, [tbilisi], [])), [
      "Narikala",
      "Botanical Garden",
    ]);
  });

  test("a sight the traveller named is not dealt again", () => {
    const named = [
      { id: narikala.id, name: "Narikala", place: "tbilisi" as const },
    ];
    assert.deepEqual(names(dealt(key, [tbilisi], named)), [
      "Sameba",
      "Botanical Garden",
    ]);
  });

  test("a shuffle deals the next of the same interest, and turns the old one down", () => {
    const p = shuffled(dealt(key, [tbilisi], []), "tbilisi", narikala.id);
    assert.deepEqual(names(p), ["Sameba", "Botanical Garden"]);
    assert.deepEqual(p.dismissed, [narikala.id]);
  });

  test("a shuffle with nothing of its interest left deals another", () => {
    const p = shuffled(dealt(key, [tbilisi], []), "tbilisi", garden.id);
    assert.deepEqual(names(p), ["Narikala", "Sameba"]);
  });

  test("a spent pool cannot shuffle", () => {
    let p = dealt(key, [tbilisi], []);
    p = shuffled(p, "tbilisi", narikala.id);
    p = shuffled(p, "tbilisi", sameba.id);
    assert.deepEqual(names(p), ["Sioni", "Botanical Garden"]);
    assert.equal(canShuffle(p, "tbilisi", garden.id), false);
  });

  test("dealt again for a new pool, the cards kept stay and the turned down stay out", () => {
    const before = removed(dealt(key, [tbilisi], []), "tbilisi", garden.id);
    const again = dealt(key, [{ ...tbilisi, count: 3 }], [], before);
    assert.deepEqual(names(again), ["Narikala", "Sameba", "Sioni"]);
  });
});

test("withPicks: the cards showing are must-sees, the turned down avoided", () => {
  const p = shuffled(dealt(key, [tbilisi], []), "tbilisi", narikala.id);
  const built = withPicks(trip, p);
  assert.deepEqual(
    built.mustSee.map((s) => s.name),
    ["Sameba", "Botanical Garden"],
  );
  assert.deepEqual(built.avoid, [narikala.id]);
  assert.equal(withPicks(trip, null), trip);
});
