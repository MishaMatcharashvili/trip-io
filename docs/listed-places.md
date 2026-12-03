# Listed places: what other websites list

Places other websites list are saved in `listed_place`, linked to the catalogue place each one is,
and shown on Explore under **On local sites**.

## What is taken, and what is not

| Site | Read | Taken |
| --- | --- | --- |
| georesto.ge | the sitemap's `/r/` pages | name, other spelling, telephone, address, page link |
| ka.legendtravel.ge | the day-trip pages | stop names, page link |
| georgiantravelguide.com | every Georgian sitemap page about one pinned place, and its English page | name in both, pin, category, telephone, address, page link |

Never their photographs, descriptions or visitors' reviews. Photographs and reviews in the app come
from the sources it already uses (Wikimedia Commons, Tripadvisor, Google).

We have **no permission** from any of these sites. On **2026-12-03** the owner chose, having been
told, to take basic facts from GeoResto and Legend Travel, and later that day to read the whole of
Georgian Travel Guide.

- GeoResto's pages say "all rights reserved"; its robots.txt allows the pages read and closes
  `/api/`, which is not asked.
- Georgian Travel Guide's terms forbid scraping, copying, linking to or otherwise using its content
  without express written permission, and any commercial use. Its robots.txt allows the pages read.

**To stop:** `DELETE FROM listed_place`, then
`DELETE FROM place WHERE source IN ('georesto', 'legendtravel', 'georgiantravelguide')`.
For one site, add `WHERE source = …` to both.

## Running it

```
pnpm catalogue:listed                             dry run: reads the sites, writes data/listed/*.json
pnpm catalogue:listed --write                     and saves
pnpm catalogue:listed --source georesto --write   one site
```

No `--` before the flags. Nothing runs it on a schedule.

Georgian Travel Guide is some four thousand pages, read one at a time: a few hours. They are kept in
`data/listed/pages` (ignored by git), so a run that stops carries on, and deleting that folder reads
the site afresh.

## How a listing is matched

`judgeListing` ([src/domain/catalogue/listed-places.ts](../src/domain/catalogue/listed-places.ts)):

- **phone**: the same number, and a like name or (between places of a kind) the same house number;
- **name**: a name all but identical, the only one such in the town, or one at the address's plus code;
- **added**: not in the catalogue and the address holds a plus code, so it can be placed. Verified
  with a telephone, raw without;
- **unsure**: probably a known place. Saved with no link, named in the report for a person;
- **unplaced**: saved, but nothing says where it is, or the catalogue has no category for it (a shop).

A listing the site pins itself (Georgian Travel Guide) is matched to a like-named place at the pin
(within 250 m, or an all but identical name within 1.5 km) and otherwise **added** at the pin; a
telephone shared with a place more than 5 km away counts as another branch's. Added places are
verified with a telephone and raw without.

A link set by hand (`match = 'manual'`) survives re-reads. Existing catalogue places are never
edited: a site's number and address live in `listed_place`, which a catalogue reload leaves alone.

## First import (2026-12-03)

| | GeoResto | Legend Travel |
| --- | --- | --- |
| listed | 206 | 70 |
| matched by phone | 132 | – |
| matched by name | 8 | 4 |
| linked by hand | – | 21 |
| added | 3 | – |
| unsure | 9 | – |
| unplaced | 54 | 45 |

167 distinct places on the map after this run. GeoResto's own coordinates are a placeholder (41.7,
44.8 in every town), so they are not read. The hand links for Legend Travel were made in the
database, matching stop names to catalogue places of the same name in the tour's area.

## Positions looked up on Google Maps (2026-12-03)

At the owner's request, listings still without a pin were searched by name on Google Maps in a
browser, by a one-off script that is not in the repository, and every result was read before it was
used: **72 listings pinned** (50 from GeoResto, 22 tour stops), 64 of them as new places and 8 on
places already held. That makes 239 distinct places on the map. Left unpinned: a restaurant Google
marks permanently closed, doubtful or wrong results, and stops that are not places ("lunch in
Kutaisi", "free time", a whole town or valley). GeoResto's 9 **unsure** pairings were left as they
are.

**Google's terms do not allow collecting its results this way, nor keeping its coordinates**
(`docs/google-places.md`, Terms). Each place added from one is marked:
`SELECT * FROM place WHERE attrs->>'positionFrom' = 'google-maps'`.

## Georgian Travel Guide

The reader and the matching are built; **its places have not been imported yet** (2026-12-03, the
pages were still being read). Do a dry run first and read the report.
