import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  georgianTravelGuideTours,
  parseTour,
} from "./georgian-travel-guide-tours.ts";

const ORIGIN = "https://georgiantravelguide.com";

const ld = (section: string, node: object, language = "ka") => `
<script type="application/ld+json">${JSON.stringify({
  "@graph": [
    { "@type": "TravelAgency", name: "The guide", telephone: "+995 000" },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        `${ORIGIN}/ka`,
        `${ORIGIN}/${language}/${section}`,
        `${ORIGIN}/ka/borjomi`,
        `${ORIGIN}/ka/park`,
        undefined,
      ].map((item, i) => ({ position: i + 1, name: "c", item })),
    },
    node,
  ],
})}</script>`;

const rafting = `${ld("tours", {
  "@type": "Product",
  name: "ჯომარდობა",
  aggregateRating: { ratingValue: 4.4, reviewCount: 16 },
})}
<div class="categories">
  <a href="${ORIGIN}/ka/what-to-do?categories=120">სათავგადასავლო ტურები</a>
</div>
<div class="location">
  <span class="icon-location"></span>
  <a href="#map">სამცხე - ჯავახეთი, ბორჯომი <span>(რუკა)</span></a>
</div>
<div class="best-time-to-visit">საუკეთესო პერიოდი: <strong>ზაფხული, მაისი</strong></div>
<div class="editor-text"><p>ამბავი <a href="${ORIGIN}/ka/monastery">მონასტერი</a>,
<a href="${ORIGIN}/ka/destinations/lake#map">ტბა</a>,
<a href="${ORIGIN}/ka/articles/category/x">სტატია</a></p></div>
<section class="tags"><a href="${ORIGIN}/ka/not-a-stop">#x</a></section>
<div class="technical-details">
  <a class="primary-contact-btn" data-prefix="tel" href="tel: +995 599 11 22 33" data-value="+995 599 11 22 33"><svg><path/></svg></a>
  <div class="list">
    <div class="item expandable">
      <span class="icon-location"></span>
      <div class="content">ბორჯომი, პარკის ქ. 1</div>
      <ul class="sub-content"><li class="sub-item">41.84, 43.39</li></ul>
    </div>
    <div class="item expandable">
      <span class="icon-language"></span>
      <div class="content">ენები</div>
      <ul class="sub-content"><li class="sub-item">ქართული</li><li class="sub-item">ინგლისური</li></ul>
    </div>
    <a target="_blank"
       href="https://raft.example/"
       class="item" data-prop="destination-website">x</a>
    <div class="item"><div class="content">ხანგრძლივობა:
      <strong>3 საათი</strong></div></div>
    <div class="item"><div class="content">ჯამური მანძილი: <strong>12 კმ</strong> </div></div>
    <div class="item"><span class="icon-difficulty"></span><div class="content">სირთულე: <strong>საშუალო</strong></div></div>
    <div class="item expandable">
      <span class="icon-map-signs"></span>
      <ul class="sub-content"><li class="sub-item"><strong class="number">163კმ</strong>&nbsp;თბილისიდან</li></ul>
    </div>
    <div class="item expandable">
      <span class="icon-includes"></span>
      <ul class="sub-content"><li class="sub-item">ჩაფხუტი</li></ul>
    </div>
    <div class="item expandable">
      <span class="icon-excludes text-danger"></span>
      <ul class="sub-content"><li class="sub-item">კვება</li></ul>
    </div>
    <div class="item expandable" data-prop="destination-opening-hours">
      <div class="sub-content"><div class="sub-item bold"><span
        class="week-day">ორშაბათი:</span> 09:00 - 20:00
      </div></div>
    </div>
  </div>
</div>
<section id="pricing"><div class="pricing-text-editor"> <p>60 ლარი</p> </div></section>
<section class="tours-in-region"><a href="${ORIGIN}/ka/another-tour">x</a></section>`;

describe("a Georgian Travel Guide tour page", () => {
  test("gives its facts", () => {
    const { stops: _, ...facts } = parseTour(rafting, "raft") ?? {
      stops: [],
    };
    assert.deepEqual(facts, {
      kind: "tour",
      name: "ჯომარდობა",
      region: "სამცხე - ჯავახეთი",
      town: "ბორჯომი",
      categories: ["სათავგადასავლო ტურები"],
      seasons: ["ზაფხული", "მაისი"],
      duration: { value: 3, unit: "hour" },
      distanceKm: 12,
      difficulty: "moderate",
      languages: ["ქართული", "ინგლისური"],
      includes: ["ჩაფხუტი"],
      excludes: ["კვება"],
      equipment: [],
      distances: [{ km: 163, from: "თბილისიდან" }],
      openingHours: [{ day: "ორშაბათი", hours: "09:00 - 20:00" }],
      price: "60 ლარი",
      phone: "+995 599 11 22 33",
      website: "https://raft.example/",
      address: "ბორჯომი, პარკის ქ. 1",
      pins: [[43.39, 41.84]],
      rating: 4.4,
      reviewCount: 16,
    });
  });

  test("names what contains it and what its text points to", () => {
    assert.deepEqual(parseTour(rafting, "raft")?.stops, [
      { pageId: "raft", role: "self" },
      { pageId: "borjomi", role: "within" },
      { pageId: "park", role: "within" },
      { pageId: "monastery", role: "mentioned" },
      { pageId: "lake", role: "mentioned" },
    ]);
  });

  test("keeps none of the prose", () => {
    assert.ok(!JSON.stringify(parseTour(rafting, "raft")).includes("ამბავი"));
  });

  test("a walk with nothing filled in is still a route", () => {
    const walk = parseTour(
      ld("routes", { "@type": "TouristAttraction", name: "ბილიკი" }),
      "walk",
    );
    assert.equal(walk?.kind, "route");
    assert.deepEqual(
      [walk?.duration, walk?.price, walk?.pins, walk?.reviewCount],
      [null, null, [], 0],
    );
  });

  test("tells a pin from an address, and one language from many", () => {
    const walk = (details: string) =>
      parseTour(
        `${ld("routes", { "@type": "TouristAttraction", name: "ბილიკი" })}
        <div class="technical-details">${details}</div>`,
        "walk",
      );
    const location = (line: string, folded: string[] = []) =>
      `<span class="icon-location"></span>
       <div class="content">${line}</div>
       <ul class="sub-content">${folded.map((f) => `<li class="sub-item">${f}</li>`).join("")}</ul>`;
    const bare = walk(
      `<span class="icon-location"></span><div class="content">43.02
       , 42.73</div>
       <span class="icon-language"></span><div class="content">ენა: <strong>ქართული</strong></div>
       <span class="icon-includes"></span><ul class="sub-content"><li>კვება</li></ul>`,
    );
    assert.deepEqual(
      [bare?.address, bare?.pins, bare?.languages],
      [null, [[42.73, 43.02]], ["ქართული"]],
    );
    const two = walk(location("2 Locations", ["41.8, 43.3", "41.9, 43.2"]));
    assert.deepEqual(
      [two?.address, two?.pins],
      [
        null,
        [
          [43.3, 41.8],
          [43.2, 41.9],
        ],
      ],
    );
  });

  test("a sight is neither", () => {
    const sight = ld("what-to-do", { "@type": "TouristAttraction", name: "x" });
    assert.equal(parseTour(sight, "x"), null);
  });
});

describe("reading the guide's tours", () => {
  test("keeps the tours and takes their English names", async () => {
    const pages: Record<string, string> = {
      [`${ORIGIN}/sitemaps/sitemap_ka.xml`]: `<urlset>
        <url><loc>${ORIGIN}/ka/raft</loc>
          <xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/en/rafting"/></url>
        <url><loc>${ORIGIN}/ka/sight</loc></url>
        <url><loc>${ORIGIN}/ka/gone</loc></url>
      </urlset>`,
      [`${ORIGIN}/ka/raft`]: rafting,
      [`${ORIGIN}/en/rafting`]: ld(
        "tours",
        { "@type": "Product", name: "Rafting" },
        "en",
      ),
      [`${ORIGIN}/ka/sight`]: ld("what-to-do", {
        "@type": "TouristAttraction",
        name: "x",
      }),
    };
    const tours = await georgianTravelGuideTours(async (url) => {
      if (!pages[url]) throw new Error(`404 from ${url}`);
      return pages[url];
    }).read();
    assert.deepEqual(
      tours.map((t) => [t.sourceId, t.name, t.nameAlt, t.urlAlt]),
      [["raft", "ჯომარდობა", "Rafting", `${ORIGIN}/en/rafting`]],
    );
  });
});
