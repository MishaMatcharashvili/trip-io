import assert from "node:assert/strict";
import { test } from "node:test";
import { popularity } from "./popularity.ts";

const unknown = { listedBy: 0, tours: 0, curated: false };

test("nobody rates, lists or tours it: nothing", () => {
  assert.equal(popularity(unknown), 0);
});

test("the top of a town's list beats a good rating few gave", () => {
  const top = popularity({
    ...unknown,
    rating: { value: 4.6, count: 5200, rank: { rank: 2, of: 300 } },
  });
  const few = popularity({ ...unknown, rating: { value: 4.9, count: 12 } });
  assert.ok(top > few);
});

test("the guides count, up to a point", () => {
  const listed = popularity({ ...unknown, listedBy: 2, tours: 3 });
  assert.ok(listed > 0);
  assert.equal(
    popularity({ ...unknown, listedBy: 3 }),
    popularity({ ...unknown, listedBy: 9 }),
  );
});
