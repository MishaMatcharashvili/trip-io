# Listed places: what other websites list

Places other websites list are saved in `listed_place`, linked to the catalogue place each one is,
and shown on Explore under **On local sites**.

## What is taken, and what is not

| Site | Read | Taken |
| --- | --- | --- |
| georesto.ge | the sitemap's `/r/` pages | name, other spelling, telephone, address, page link |
| ka.legendtravel.ge | the day-trip pages | stop names, page link |
| georgiantravelguide.com | **not read** | nothing |

Never their photographs, descriptions or visitors' reviews. Photographs and reviews in the app come
from the sources it already uses (Wikimedia Commons, Tripadvisor, Google).

We have **no permission** from any of these sites. The owner chose on **2026-12-03**, having been
told, to take basic facts from GeoResto and Legend Travel. GeoResto's pages say "all rights
reserved"; its robots.txt allows the pages read and closes `/api/`, which is not asked.
Georgian Travel Guide's copyright terms require buying the rights for commercial use of its
material, so it is left out until it gives permission.

**To stop:** `DELETE FROM listed_place`, then
`DELETE FROM place WHERE source IN ('georesto', 'legendtravel')`.

## Running it

```
pnpm catalogue:listed                             dry run: reads the sites, writes data/listed/*.json
pnpm catalogue:listed --write                     and saves
pnpm catalogue:listed --source georesto --write   one site
```

No `--` before the flags. Nothing runs it on a schedule.

## How a listing is matched

`judgeListing` ([src/domain/catalogue/listed-places.ts](../src/domain/catalogue/listed-places.ts)):

- **phone**: the same number, and a like name or (between places of a kind) the same house number;
- **name**: a name all but identical, the only one such in the town, or one at the address's plus code;
- **added**: not in the catalogue and the address holds a plus code, so it can be placed. Verified
  with a telephone, raw without;
- **unsure**: probably a known place. Saved with no link, named in the report for a person;
- **unplaced**: saved, but nothing says where it is.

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

167 distinct places on the map. GeoResto's own coordinates are a placeholder (41.7, 44.8 in every
town), so they are not read. The hand links for Legend Travel were made in the database, matching
stop names to catalogue places of the same name in the tour's area.

Some sights a tour names were not found in the catalogue under any spelling searched, among them
Gelati, Ananuri fortress, Bodbe monastery, Jvari, the Martvili and Okatse canyons and the Dry Bridge
market. Some other unplaced stops are not places at all ("lunch in Kutaisi", "free time").
