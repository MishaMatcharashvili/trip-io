import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { georgianTravelGuide, parsePage } from "./georgian-travel-guide.ts";

const page = (node: object, ids: number[], trail: string[]) => `
<script type="application/ld+json">${JSON.stringify({
  "@graph": [
    { "@type": "TravelAgency", name: "The guide", telephone: "+995 000" },
    {
      "@type": "BreadcrumbList",
      itemListElement: trail.map((name, i) => ({ position: i + 1, name })),
    },
    node,
  ],
})}</script>
<div class="categories">${ids
  .map((id) => `<a href="https://x.test/ka/what-to-do?categories=${id}">c</a>`)
  .join("")}</div>`;

const fort = {
  "@type": "TouristAttraction",
  name: "ციხე, დუშეთი",
  geo: { latitude: 42.16, longitude: 44.7 },
  address: { streetAddress: "" },
};
const trail = ["მთავარი", "რა ვნახოთ", "მცხეთა-მთიანეთი", "დუშეთი", "ციხე"];

describe("a Georgian Travel Guide page", () => {
  test("gives its pin, town and the most telling category", () => {
    assert.deepEqual(parsePage(page(fort, [25, 11], trail)), {
      name: "ციხე",
      lonLat: [44.7, 42.16],
      address: null,
      phone: null,
      town: "დუშეთი",
      category: "fort",
    });
  });

  test("a hotel is a hotel, with its own number and not the site's", () => {
    const hotel = { ...fort, "@type": "Hotel", telephone: "+995 599 11 22 33" };
    const facts = parsePage(page(hotel, [36], trail));
    assert.equal(facts?.category, "hotel");
    assert.equal(facts?.phone, "+995 599 11 22 33");
  });

  test("a village, or a page with no pin, is no place", () => {
    assert.equal(parsePage(page(fort, [6], trail)), null);
    assert.equal(
      parsePage(page({ ...fort, geo: undefined }, [11], trail)),
      null,
    );
    const town = { ...fort, "@type": "TouristDestination" };
    assert.equal(parsePage(page(town, [], trail)), null);
  });

  test("a shop has no category of ours", () => {
    assert.equal(parsePage(page(fort, [19], trail))?.category, null);
  });
});

describe("reading the guide", () => {
  test("reads the Georgian page and takes the English name", async () => {
    const pages: Record<string, string> = {
      "https://georgiantravelguide.com/sitemaps/sitemap_ka.xml": `<urlset>
        <url><loc>https://georgiantravelguide.com/ka/tsikhe</loc>
          <xhtml:link rel="alternate" hreflang="en" href="https://georgiantravelguide.com/en/fort"/></url>
        <url><loc>https://georgiantravelguide.com/ka/gone</loc></url>
        <url><loc>https://georgiantravelguide.com/ka/what-to-do/in/tbilisi</loc></url>
      </urlset>`,
      "https://georgiantravelguide.com/ka/tsikhe": page(fort, [11], trail),
      "https://georgiantravelguide.com/en/fort": page(
        { ...fort, name: "Fort" },
        [11],
        ["Home", "What to do", "Mtskheta", "Dusheti", "Fort"],
      ),
    };
    const places = await georgianTravelGuide(async (url) => {
      if (!pages[url]) throw new Error(`404 from ${url}`);
      return pages[url];
    }).read();
    assert.deepEqual(
      places.map((p) => [p.sourceId, p.name, p.nameAlt, p.kind]),
      [["tsikhe", "ციხე", "Fort", "sight"]],
    );
  });
});
