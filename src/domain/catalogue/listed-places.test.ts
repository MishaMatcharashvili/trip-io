import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { LonLat } from "../geo.ts";
import {
  catalogueNames,
  judgeListing,
  type KnownPlace,
  type ListedPlace,
  phoneKey,
  sameTown,
  type Town,
} from "./listed-places.ts";

const RUSTAVI: LonLat = [45.015, 41.5467];
const towns: Town[] = [{ nameKa: "რუსთავი", lonLat: RUSTAVI }];

const listed = (over: Partial<ListedPlace> = {}): ListedPlace => ({
  source: "directory",
  sourceId: "1",
  kind: "eatery",
  name: "კიოტო",
  nameAlt: "Kyoto",
  phone: "599 11 22 33",
  address: "შევჩენკოს ქ., რუსთავი",
  city: "რუსთავი",
  url: "https://example.test/r/1",
  ...over,
});

const known = (id: string, over: Partial<KnownPlace> = {}): KnownPlace => ({
  id,
  name: "Kyoto",
  nameKa: null,
  category: "restaurant",
  phones: [],
  address: null,
  lonLat: RUSTAVI,
  region: "რუსთავი",
  ...over,
});

describe("telephones and towns", () => {
  test("a number is the same however it is written", () => {
    assert.equal(phoneKey("+995 599 11-22-33"), "599112233");
    assert.equal(phoneKey("599112233"), "599112233");
    assert.equal(phoneKey("123"), null);
  });

  test("a municipality is its town", () => {
    assert.ok(sameTown("გორი", "გორის მუნიციპალიტეტი"));
    assert.ok(sameTown("მცხეთა", "მცხეთის მუნიციპალიტეტი"));
    assert.ok(!sameTown("რუსთავი", "თბილისი"));
  });
});

describe("which catalogue place a listing is", () => {
  test("the same number and a like name", () => {
    const place = known("a", { phones: ["+995599112233"], region: "თბილისი" });
    assert.deepEqual(judgeListing(listed(), [place], towns), {
      kind: "matched",
      placeId: "a",
      by: "phone",
    });
  });

  test("the same number under another name is left for a person", () => {
    const hotel = known("h", {
      name: "Ibis Styles",
      category: "hotel",
      phones: ["599112233"],
    });
    assert.deepEqual(judgeListing(listed(), [hotel], towns), {
      kind: "unsure",
      placeId: "h",
    });
  });

  test("another spelling at the same number and house is the same place", () => {
    const at = {
      phones: ["599112233"],
      name: "Mussels",
      address: "21 Atoni St",
    };
    const listing = listed({ address: "ათონელის 21, 0137" });
    assert.equal(
      judgeListing(listing, [known("m", at)], towns).kind,
      "matched",
    );
    const hotel = known("h", { ...at, category: "hotel" });
    assert.equal(judgeListing(listing, [hotel], towns).kind, "unsure");
  });

  test("the same name in another town is another place", () => {
    const elsewhere = known("t", { region: "თბილისი" });
    assert.deepEqual(judgeListing(listed(), [elsewhere], towns), {
      kind: "unplaced",
    });
    assert.deepEqual(judgeListing(listed(), [known("r")], towns), {
      kind: "matched",
      placeId: "r",
      by: "name",
    });
  });

  test("a name two places in town carry is left for a person", () => {
    const verdict = judgeListing(listed(), [known("a"), known("b")], towns);
    assert.equal(verdict.kind, "unsure");
  });

  test("an unknown place with a plus code can be put on the map", () => {
    const verdict = judgeListing(
      listed({ address: "HXCQ+QGJ, რუსთავი" }),
      [],
      towns,
    );
    assert.equal(verdict.kind, "new");
    if (verdict.kind !== "new") return;
    assert.ok(Math.abs(verdict.lonLat[0] - RUSTAVI[0]) < 0.1);
    assert.ok(Math.abs(verdict.lonLat[1] - RUSTAVI[1]) < 0.1);
  });

  test("a sight is not a restaurant of the same name", () => {
    const sight = listed({ kind: "sight", phone: null, city: null });
    assert.deepEqual(judgeListing(sight, [known("a")], towns), {
      kind: "unplaced",
    });
  });
});

describe("a listing the site pins itself", () => {
  const pinned = listed({ phone: null, city: null, lonLat: RUSTAVI });
  const north = (km: number): LonLat => [RUSTAVI[0], RUSTAVI[1] + km / 111];

  test("is a like-named place beside the pin", () => {
    const beside = known("b", { name: "Kyoto Rustavi", lonLat: north(0.1) });
    assert.equal(judgeListing(pinned, [beside], towns).kind, "matched");
  });

  test("is new at the pin when its namesake is far off", () => {
    const far = known("f", { lonLat: north(8) });
    assert.deepEqual(judgeListing(pinned, [far], towns), {
      kind: "new",
      lonLat: RUSTAVI,
    });
  });

  test("does not take a far branch's number for itself", () => {
    const branch = known("n", { phones: ["599112233"], lonLat: north(40) });
    const one = listed({ lonLat: RUSTAVI });
    assert.equal(judgeListing(one, [branch], towns).kind, "new");
  });

  test("is not added when the catalogue has no such kind", () => {
    const shop = { ...pinned, category: null };
    assert.deepEqual(judgeListing(shop, [], towns), { kind: "unplaced" });
  });

  test("is not placed by a pin outside Georgia", () => {
    const abroad = listed({ phone: null, city: null, lonLat: [2.35, 48.85] });
    assert.equal(judgeListing(abroad, [], towns).kind, "unplaced");
  });
});

describe("names", () => {
  test("Latin to show, Georgian beside it", () => {
    assert.deepEqual(catalogueNames(listed()), {
      name: "Kyoto",
      nameKa: "კიოტო",
    });
    assert.deepEqual(catalogueNames(listed({ nameAlt: null })), {
      name: "Kioto",
      nameKa: "კიოტო",
    });
  });
});
