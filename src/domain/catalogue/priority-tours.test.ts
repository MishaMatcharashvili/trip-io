import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { placeStops } from "./priority-tours.ts";

describe("a tour's stops", () => {
  test("are the pages the site's listings know of", () => {
    assert.deepEqual(
      placeStops(
        [
          { pageId: "a-region", role: "within" },
          { pageId: "monastery", role: "mentioned" },
        ],
        new Set(["monastery"]),
      ),
      [{ pageId: "monastery", role: "mentioned" }],
    );
  });

  test("count a page once, in the closest of its roles", () => {
    assert.deepEqual(
      placeStops(
        [
          { pageId: "park", role: "mentioned" },
          { pageId: "park", role: "within" },
          { pageId: "park", role: "mentioned" },
        ],
        new Set(["park"]),
      ),
      [{ pageId: "park", role: "within" }],
    );
  });
});
