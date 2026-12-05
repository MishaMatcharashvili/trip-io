// A real trip for a real account, so the web client has something to render
// while nobody has planned one yet. It runs the same generation a traveller's
// /new does, starting yesterday by default so the trip is live: one day done,
// one day today, the rest ahead.
//
//   npm run seed:trip -- --email you@example.com
//   npm run seed:trip -- --email you@example.com --places tbilisi,kazbegi,kakheti --days 6
//   npm run seed:trip -- --email you@example.com --model      # compose with OpenAI
//
// Without --model the composer is skipped and the pipeline's deterministic
// template plan is used: no API key, no cost, the same trip every time. Sign up
// in the app first; the account must exist.

import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { generateTrip } from "../../src/bll/trip-generation.ts";
import { startFreeWatch } from "../../src/bll/watch-pass.ts";
import { db } from "../../src/dal/client.ts";
import { user } from "../../src/dal/schema/index.ts";
import { destinationSlugs } from "../../src/domain/catalogue/destinations.ts";
import { dayKey } from "../../src/domain/trip/document.ts";
import type { Composer } from "../../src/domain/trip/generate/pipeline.ts";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    places: { type: "string", default: "tbilisi,kazbegi" },
    // Where the trip starts and finishes; neither is a stop.
    from: { type: "string", default: "tbilisi" },
    to: { type: "string", default: "tbilisi" },
    days: { type: "string", default: "5" },
    // Days from today the trip starts on; -1 makes today its second day.
    start: { type: "string", default: "-1" },
    model: { type: "boolean", default: false },
  },
});

if (!values.email) {
  console.error("usage: npm run seed:trip -- --email you@example.com");
  process.exit(1);
}

const [owner] = await db
  .select({ id: user.id })
  .from(user)
  .where(eq(user.email, values.email));
if (!owner) {
  console.error(`no account for ${values.email} — sign up in the app first`);
  process.exit(1);
}

const places = values.places.split(",");
for (const place of [...places, values.from, values.to]) {
  if (!destinationSlugs.includes(place)) {
    console.error(
      `unknown place ${place}; one of ${destinationSlugs.join(", ")}`,
    );
    process.exit(1);
  }
}

const skipModel: Composer = async () => {
  throw new Error("seed: composer skipped, template plan wanted");
};

const result = await generateTrip(
  {
    startDate: dayKey(Date.now() + Number(values.start) * 86_400_000),
    days: Number(values.days),
    places,
    start: values.from,
    finish: values.to,
    pace: "moderate",
    dayEnds: "20:00",
    interests: ["heritage", "nature", "food"],
    party: { adults: 2, children: 0 },
    mobility: "moderate",
    budgetEur: 900,
    ownCar: false,
    freeNights: 0,
    home: null,
    mustSee: [],
    avoid: [],
    notes: "",
  },
  owner.id,
  values.model ? {} : { compose: skipModel },
);

if (!result.ok) {
  console.error(JSON.stringify(result, null, 1));
  process.exit(1);
}

// The account's free first watch, when it still has one; otherwise the trip is
// planned but not watched until a pass is bought on /plans.
const watch = await startFreeWatch(result.tripId, owner.id);

const stops = Object.keys(result.doc.nodes).length;
const base = process.env.APP_URL ?? "http://localhost:3000";
console.log(
  `${stops} stops from ${result.source}, ${watch.ok ? "watched (free pass)" : "not watched"} → ${base}/trips/${result.tripId}`,
);
process.exit(0);
