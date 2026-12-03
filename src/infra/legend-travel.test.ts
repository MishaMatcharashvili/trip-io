import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { legendTravel, parseStops, tourPages } from "./legend-travel.ts";

const tour = `<ul class="itin-list">
  <li><span class="itin-num">1</span><div><b>ნარიყალას ციხესიმაგრე,</b><span class="d">ხედები.</span></div></li>
  <li><span class="itin-num">2</span><div><b>მშვიდობის ხიდი -</b><span class="d">ხიდი.</span></div></li>
</ul>`;

describe("Legend Travel", () => {
  test("the tours the index links to, each once", () => {
    const index = `<a href="/excursiontbilisi">a</a>
      <a href="https://ka.legendtravel.ge/excursiontbilisi">b</a>
      <a href="/transfers">c</a>`;
    assert.deepEqual(tourPages(index), [
      "https://ka.legendtravel.ge/excursiontbilisi",
    ]);
  });

  test("a stop's name, without what led into its description", () => {
    assert.deepEqual(parseStops(tour), [
      "ნარიყალას ციხესიმაგრე",
      "მშვიდობის ხიდი",
    ]);
  });

  test("a sight two tours pass is listed once", async () => {
    const source = legendTravel(async (url) =>
      url.endsWith("daytrip-georgia")
        ? `<a href="/excursionone">1</a><a href="/excursiontwo">2</a>`
        : tour,
    );
    const stops = await source.read();
    assert.equal(stops.length, 2);
    assert.equal(stops[0].url, "https://ka.legendtravel.ge/excursionone");
  });
});
