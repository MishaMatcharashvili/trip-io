import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { georesto, parseRestaurant, restaurantPages } from "./georesto.ts";

const URL = "https://georesto.ge/r/abc123";
const page = (data: unknown) =>
  `<html><script type="application/ld+json">${JSON.stringify(data)}</script></html>`;

const restaurant = {
  "@type": "Restaurant",
  name: "კაფე მაგალითი",
  alternateName: "Cafe Example",
  telephone: " 599 11 22 33",
  image: "https://example.test/photo.jpg",
  description: "words that are theirs",
  address: { streetAddress: "HXCQ+QGJ, რუსთავი", addressLocality: "რუსთავი" },
  geo: { latitude: 41.7, longitude: 44.8 },
};

describe("GeoResto", () => {
  test("the sitemap's restaurant pages, and nothing else in it", () => {
    const sitemap = `<loc>https://georesto.ge/blog/x</loc><loc>${URL}</loc>`;
    assert.deepEqual(restaurantPages(sitemap), [{ id: "abc123", url: URL }]);
  });

  test("a page gives facts only: no photograph, prose or coordinates", () => {
    assert.deepEqual(
      parseRestaurant(page(restaurant), { id: "abc123", url: URL }),
      {
        source: "georesto",
        sourceId: "abc123",
        kind: "eatery",
        name: "კაფე მაგალითი",
        nameAlt: "Cafe Example",
        phone: "599 11 22 33",
        address: "HXCQ+QGJ, რუსთავი",
        city: "რუსთავი",
        url: URL,
      },
    );
  });

  test("a page without a restaurant is nothing", () => {
    const at = { id: "abc123", url: URL };
    assert.equal(parseRestaurant(page({ "@type": "WebSite" }), at), null);
    assert.equal(parseRestaurant("<html></html>", at), null);
  });

  test("reads the sitemap, then each page", async () => {
    const asked: string[] = [];
    const source = georesto(async (url) => {
      asked.push(url);
      return url.endsWith(".xml") ? `<loc>${URL}</loc>` : page(restaurant);
    });
    assert.equal((await source.read()).length, 1);
    assert.deepEqual(asked, ["https://georesto.ge/sitemap.xml", URL]);
  });
});
