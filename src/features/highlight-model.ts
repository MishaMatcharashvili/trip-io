import { z } from "zod";
import { MAX_PLACES } from "../domain/catalogue/destinations.ts";
import {
  type Constraints,
  MAX_AVOID,
  MAX_MUST_SEE,
  type MustSee,
} from "../domain/trip/generate/constraints.ts";
import {
  dealHighlights,
  type Highlight,
  MAX_HIGHLIGHTS_PER_PLACE,
  nextHighlight,
  type PlaceHighlights,
  placeHighlights,
} from "../domain/trip/generate/highlights.ts";

// The cards on /new as the page keeps them: the pool the server sent for each
// place, the cards showing, and the sights turned down. Dealing and
// shuffling are the domain's (highlights.ts); this is the bookkeeping, and
// what the build is sent: the cards showing as must-sees, the ones turned
// down as places to avoid.

export const picks = z.object({
  /** The route and the interests the pool was read for (picksKey). */
  for: z.string().max(2000),
  places: z.array(placeHighlights).max(MAX_PLACES),
  /** The cards showing, by place. */
  shown: z.record(z.string(), z.array(z.uuid()).max(MAX_HIGHLIGHTS_PER_PLACE)),
  /** Turned down: never planned. */
  dismissed: z.array(z.uuid()).max(MAX_AVOID),
});
export type Picks = z.infer<typeof picks>;

/** What the cards depend on: a different route or different interests read them again. */
export const picksKey = (c: Pick<Constraints, "places" | "interests">) =>
  JSON.stringify([[...new Set(c.places)], [...c.interests].sort()]);

const byId = (p: Picks) =>
  new Map(p.places.flatMap((h) => h.pool.map((s) => [s.id, s] as const)));

/**
 * The cards for a new pool: those still showing that are in it stay, the
 * rest are dealt, none of them turned down or already named by the traveller.
 */
export function dealt(
  key: string,
  places: readonly PlaceHighlights[],
  named: readonly MustSee[],
  before?: Picks | null,
): Picks {
  const dismissed = before?.dismissed ?? [];
  const out = new Set([...dismissed, ...named.map((s) => s.id)]);
  const shown: Picks["shown"] = {};
  for (const h of places) {
    const pool = h.pool.filter((s) => !out.has(s.id));
    const inPool = new Set(pool.map((s) => s.id));
    const kept = (before?.shown[h.place] ?? [])
      .filter((id) => inPool.has(id))
      .slice(0, h.count);
    const fresh = dealHighlights(
      pool.filter((s) => !kept.includes(s.id)),
      h.count - kept.length,
    );
    shown[h.place] = [...kept, ...fresh.map((s) => s.id)];
  }
  return { for: key, places: [...places], shown, dismissed };
}

/** The cards showing for a place, as sights. */
export function showing(p: Picks, place: string): Highlight[] {
  const sights = byId(p);
  return (p.shown[place] ?? []).flatMap((id) => sights.get(id) ?? []);
}

/** A card turned down: gone, and never planned. */
export function removed(p: Picks, place: string, id: string): Picks {
  return {
    ...p,
    shown: {
      ...p.shown,
      [place]: (p.shown[place] ?? []).filter((x) => x !== id),
    },
    dismissed: [...new Set([...p.dismissed, id])].slice(-MAX_AVOID),
  };
}

/**
 * A card shuffled: turned down, and the next best known sight of the same
 * interest dealt in its place, or none when the pool is spent.
 */
export function shuffled(p: Picks, place: string, id: string): Picks {
  const sight = byId(p).get(id);
  const pool = p.places.find((h) => h.place === place)?.pool ?? [];
  const taken = new Set([...Object.values(p.shown).flat(), ...p.dismissed, id]);
  const next = sight ? nextHighlight(pool, taken, sight.interest) : null;
  const without = removed(p, place, id);
  if (!next) return without;
  const cards = p.shown[place] ?? [];
  return {
    ...without,
    shown: {
      ...without.shown,
      [place]: cards.map((x) => (x === id ? next.id : x)),
    },
  };
}

/** Whether a shuffle has anything left to deal for this card. */
export function canShuffle(p: Picks, place: string, id: string): boolean {
  const pool = p.places.find((h) => h.place === place)?.pool ?? [];
  const taken = new Set([...Object.values(p.shown).flat(), ...p.dismissed]);
  return pool.some((s) => s.id !== id && !taken.has(s.id));
}

/**
 * The trip the build is sent: the cards showing join the sights the
 * traveller named, and the ones turned down are avoided, unless named.
 */
export function withPicks(c: Constraints, p: Picks | null): Constraints {
  if (!p) return c;
  const named = new Set(c.mustSee.map((s) => s.id));
  const kept: MustSee[] = p.places.flatMap((h) =>
    showing(p, h.place)
      .filter((s) => !named.has(s.id) && c.places.includes(s.place))
      .map((s) => ({ id: s.id, name: s.name.slice(0, 120), place: s.place })),
  );
  const mustSee = [...c.mustSee, ...kept].slice(0, MAX_MUST_SEE);
  const insisted = new Set(mustSee.map((s) => s.id));
  return {
    ...c,
    mustSee,
    avoid: [
      ...new Set([
        ...c.avoid,
        ...p.dismissed.filter((id) => !insisted.has(id)),
      ]),
    ].slice(0, MAX_AVOID),
  };
}
