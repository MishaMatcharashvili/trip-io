import { destinationName } from "@/domain/catalogue/destinations";
import type {
  Highlight,
  PlaceHighlights,
} from "@/domain/trip/generate/highlights";
import { Card } from "@/ui/card";
import { Chip } from "@/ui/chip";
import { cx } from "@/ui/cx";
import { Icon } from "@/ui/icon";
import { Eyebrow, Num } from "@/ui/text";
import { interestNames } from "./constraint-labels";

// The step between the conversation and the build on /new: for each place on
// the route, the sights of what the traveller enjoys that it is known for.
// Each card the traveller leaves is a stop the trip makes; a shuffle turns it
// down and deals the next best known; a cross turns it down for good. What is
// turned down is never planned. The build is the card's own button, below.

const kinds: Record<string, string> = {
  christian_place_of_worship: "Church",
  muslim_place_of_worship: "Mosque",
  jewish_place_of_worship: "Synagogue",
  historic_site: "Historic site",
  castle: "Castle",
  fort: "Fortress",
  monument: "Monument",
  sculpture_statue: "Monument",
  museum: "Museum",
  art_gallery: "Gallery",
  national_park: "National park",
  nature_reserve: "Nature reserve",
  park: "Park",
  garden: "Garden",
  recreational_trail_or_path: "Trail",
  mountain: "Mountain",
  lake: "Lake",
  waterfall: "Waterfall",
  hot_springs: "Hot springs",
  beach: "Beach",
  winery: "Winery",
  brewery: "Brewery",
  distillery: "Distillery",
  farmers_market: "Market",
};

const kindOf = (category: string) =>
  kinds[category] ?? category.replace(/_/g, " ");

/** "4.7 · 9,000 reviews · #2 of 300 in town", as much as is known. */
function fame(h: Highlight) {
  const r = h.rating;
  if (!r) return null;
  return [
    `★ ${r.value.toFixed(1)}`,
    `${r.count.toLocaleString("en-GB")} reviews`,
    r.rank ? `#${r.rank.rank} of ${r.rank.of} in town` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function HighlightCards({
  places,
  showing,
  canShuffle,
  loading,
  error,
  onShuffle,
  onRemove,
  children,
}: {
  /** The pool for each place, or null while it is read. */
  places: PlaceHighlights[] | null;
  showing: (place: string) => Highlight[];
  canShuffle: (place: string, id: string) => boolean;
  loading: boolean;
  /** Why the cards could not be read; the build still works without them. */
  error: string | null;
  onShuffle: (place: string, id: string) => void;
  onRemove: (place: string, id: string) => void;
  /** The build, and what it says. */
  children?: React.ReactNode;
}) {
  return (
    <Card
      accent="agent"
      className="flex flex-col gap-4 px-4 py-3.5 shadow-agent motion-safe:animate-pop-in"
    >
      <div className="flex flex-col gap-1">
        <Eyebrow tone="agent">What you’ll see</Eyebrow>
        <span className="text-small text-ink-muted">
          The places each stop is known for, of what you enjoy. Keep a card and
          the trip goes there; shuffle it for another, or take it out. Nothing
          you take out is planned.
        </span>
      </div>

      {loading && !places ? (
        <div className="grid gap-2.5 sm:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[92px] animate-pulse rounded-card bg-surface-subtle"
            />
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-small text-assumed">
          {error}
        </p>
      ) : null}

      {places?.map((h) => {
        const cards = showing(h.place);
        return (
          <section key={h.place} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-small font-semibold">
                {destinationName(h.place)}
              </span>
              <span className="text-mini text-ink-faint">
                <Num>{cards.length}</Num>{" "}
                {cards.length === 1 ? "stop" : "stops"}
              </span>
            </div>
            {h.pool.length === 0 ? (
              <p className="text-small text-ink-muted">
                Nothing here of what you enjoy. Its days will be meals, a walk
                and time of your own, nothing you didn’t choose.
              </p>
            ) : cards.length === 0 ? (
              <p className="text-small text-ink-muted">
                No stops kept here: the planner will choose from what you enjoy.
              </p>
            ) : (
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {cards.map((s, i) => (
                  <li
                    key={s.id}
                    style={{ animationDelay: `${i * 50}ms` }}
                    className="motion-safe:animate-pop-in"
                  >
                    <HighlightCard
                      sight={s}
                      shuffle={
                        canShuffle(h.place, s.id)
                          ? () => onShuffle(h.place, s.id)
                          : undefined
                      }
                      remove={() => onRemove(h.place, s.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {h.pool.length > 0 && h.pool.length < h.count ? (
              <p className="text-mini text-ink-muted">
                Only {h.pool.length} of what you enjoy in{" "}
                {destinationName(h.place)}: the rest of the time there is your
                own.
              </p>
            ) : null}
          </section>
        );
      })}

      {children}
    </Card>
  );
}

function HighlightCard({
  sight,
  shuffle,
  remove,
}: {
  sight: Highlight;
  /** Absent when the pool has nothing left to deal. */
  shuffle?: () => void;
  remove: () => void;
}) {
  const known = fame(sight);
  return (
    <Card className="flex h-full flex-col gap-2 px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-small font-semibold leading-snug">
            {sight.name}
          </span>
          <span className="text-mini text-ink-muted">
            {kindOf(sight.category)}
            {known ? (
              <>
                {" · "}
                <Num>{known}</Num>
              </>
            ) : null}
          </span>
        </div>
        <button
          type="button"
          onClick={remove}
          aria-label={`Take ${sight.name} out`}
          className="-mr-1 -mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-control text-ink-faint transition-colors hover:bg-surface-subtle hover:text-ink"
        >
          <Icon name="close" size={13} />
        </button>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2">
        <Chip size="sm">{interestNames[sight.interest]}</Chip>
        <button
          type="button"
          onClick={shuffle}
          disabled={!shuffle}
          aria-label={`Show another instead of ${sight.name}`}
          className={cx(
            "flex items-center gap-1.5 rounded-control px-2 py-1 text-mini font-medium text-agent transition-colors hover:bg-agent-tint",
            "disabled:cursor-not-allowed disabled:text-ink-faint disabled:hover:bg-transparent",
          )}
        >
          <Icon name="shuffle" size={13} />
          {shuffle ? "Shuffle" : "No more"}
        </button>
      </div>
    </Card>
  );
}
