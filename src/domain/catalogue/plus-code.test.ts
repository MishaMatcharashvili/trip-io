import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { LonLat } from "../geo.ts";
import { decodePlusCode, findPlusCode } from "./plus-code.ts";

const close = (got: LonLat | null, want: LonLat) => {
  assert.ok(got, "decoded");
  assert.ok(Math.abs(got[0] - want[0]) < 0.0002, `lon ${got[0]}`);
  assert.ok(Math.abs(got[1] - want[1]) < 0.0002, `lat ${got[1]}`);
};

describe("plus codes", () => {
  test("is found inside an address, whichever script surrounds it", () => {
    assert.equal(findPlusCode("HXCQ+QGJ, რუსთავი"), "HXCQ+QGJ");
    assert.equal(findPlusCode("pprp+5wg თბილისი 0177"), "PPRP+5WG");
    assert.equal(findPlusCode("26 Cholokashvili St"), null);
    assert.equal(findPlusCode("+995 599 12 34 56"), null);
  });

  test("a full code is where the specification says", () => {
    close(decodePlusCode("8FVC9G8F+6X", [0, 0]), [8.524997, 47.36559]);
  });

  test("a short code is the one nearest the town", () => {
    close(decodePlusCode("9G8F+6X", [8.6, 47.4]), [8.524997, 47.36559]);
    // A town over the degree line still reads the code beside it.
    close(decodePlusCode("9G8F+6X", [8.6, 46.99]), [8.524997, 47.36559]);
  });
});
