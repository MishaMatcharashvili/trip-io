"use client";

import { useState } from "react";
import { destinationName, MAX_PLACES } from "@/domain/catalogue/destinations";
import {
  type Constraints,
  DAY_ENDS_RANGE,
  type Interest,
  MAX_NAMED_SIGHTS,
  type MustSee,
  pinSight,
  routeOf,
  sightsOnRoute,
} from "@/domain/trip/generate/constraints";
import type { Assessment, Judgement } from "@/domain/trip/generate/feasibility";
import { Card } from "@/ui/card";
import { cx } from "@/ui/cx";
import { Icon } from "@/ui/icon";
import { NumberField } from "@/ui/number-field";
import { Eyebrow } from "@/ui/text";
import { interestNames } from "./constraint-labels";
import { PlaceSearch } from "./place-search";

// What the trip will be built from, as five cards. Any card can be corrected
// by hand.
//
// A card's colour says where its value came from: yellow is my assumption,
// green is the traveller's own word, and red is something that cannot be done
// (src/domain/trip/generate/feasibility.ts). Why it cannot is said once, on
// the sketch above them (planner-cards.tsx).

const interests: Interest[] = ["heritage", "nature", "culture", "food"];

/** Every half hour a day may end at, from the earliest to the latest. */
const dayEndChoices = (() => {
  const [from, to] = DAY_ENDS_RANGE.map(
    (t) => Number(t.slice(0, 2)) * 2 + Number(t.slice(3)) / 30,
  );
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const half = from + i;
    return `${String(Math.floor(half / 2)).padStart(2, "0")}:${half % 2 ? "30" : "00"}`;
  });
})();

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

type Field = "places" | "days" | "budget" | "interests" | "party";

type Standing = "assumed" | "said" | "impossible";

/** Washes, not fills: the card still reads as a card, in both themes. */
const standings: Record<Standing, { card: string; label: string }> = {
  assumed: { card: "border-assumed/40 bg-assumed/10", label: "text-assumed" },
  said: { card: "border-ok/35 bg-ok/10", label: "text-ok" },
  impossible: { card: "border-alert/45 bg-alert/10", label: "text-alert" },
};

const legend: [Standing, string][] = [
  ["assumed", "My assumption"],
  ["said", "From you"],
  ["impossible", "Can’t be done"],
];

function Toggle({
  on,
  children,
  onClick,
}: {
  on: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "rounded-full border px-3 py-1 text-mini font-medium transition-colors",
        on
          ? "border-agent bg-agent-tint text-agent"
          : "border-control bg-surface text-ink-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

const chip =
  "inline-flex h-8 items-center gap-1 rounded-full border border-control bg-surface pl-3 pr-1 text-mini font-medium";
const chipButton =
  "flex size-6 items-center justify-center rounded-full text-ink-faint hover:bg-fill hover:text-ink";

/**
 * The places the trip visits, in the order it visits them, and the sights in
 * them the traveller insists on. Both are found by typing: a town or region
 * is a day of its own, a sight brings its town along (`pinSight`). Any place
 * can be moved earlier; where the trip starts and finishes is
 * `EndpointsEditor`'s.
 */
function PlacesEditor({
  places,
  sights,
  onChange,
}: {
  places: string[];
  sights: MustSee[];
  onChange: (patch: Pick<Constraints, "places" | "mustSee">) => void;
}) {
  const earlier = (i: number) => {
    const next = [...places];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange({ places: next, mustSee: sights });
  };
  return (
    <>
      {places.map((slug, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a round trip names a place twice
          key={`${slug}-${i}`}
          className={chip}
        >
          {destinationName(slug)}
          {i > 0 ? (
            <button
              type="button"
              aria-label={`Visit ${destinationName(slug)} earlier`}
              onClick={() => earlier(i)}
              className={chipButton}
            >
              <Icon name="chevronLeft" size={13} />
            </button>
          ) : null}
          {places.length > 1 ? (
            <button
              type="button"
              aria-label={`Remove ${destinationName(slug)}`}
              onClick={() => {
                const next = places.filter((_, j) => j !== i);
                onChange({
                  places: next,
                  mustSee: sightsOnRoute({ places: next, mustSee: sights }),
                });
              }}
              className={chipButton}
            >
              ×
            </button>
          ) : null}
        </span>
      ))}
      {sights.map((s) => (
        <span
          key={s.id}
          className={cx(chip, "border-agent-line bg-agent-tint")}
        >
          <Icon name="bookmark" size={12} className="text-agent" />
          {s.name}
          <button
            type="button"
            aria-label={`No need to see ${s.name}`}
            onClick={() =>
              onChange({ places, mustSee: sights.filter((x) => x.id !== s.id) })
            }
            className={chipButton}
          >
            ×
          </button>
        </span>
      ))}
      {places.length < MAX_PLACES || sights.length < MAX_NAMED_SIGHTS ? (
        <PlaceSearch
          label="Add a place or a sight"
          placeholder="Add a town or a sight…"
          onDestination={(slug) => {
            if (places.length < MAX_PLACES) {
              onChange({ places: [...places, slug], mustSee: sights });
            }
          }}
          onSight={(sight) => {
            const next = pinSight({ places, mustSee: sights }, sight);
            onChange({ places: next.places, mustSee: next.mustSee });
          }}
        />
      ) : null}
    </>
  );
}

const selectClass =
  "h-8 rounded-control border border-control bg-surface px-2 text-mini text-ink";

/** One end of the trip: its town, and a search to change it when asked. */
function EndpointField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (slug: string) => void;
}) {
  const [changing, setChanging] = useState(false);
  return (
    <span className="flex items-center gap-2 text-small">
      {label}
      {changing ? (
        <PlaceSearch
          label={`${label} in`}
          placeholder="Type a town…"
          destinationsOnly
          autoFocus
          onDestination={(slug) => {
            onChange(slug);
            setChanging(false);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setChanging(true)}
          aria-label={`${label}: ${destinationName(value)}. Change`}
          className={cx(chip, "pr-3 hover:text-ink")}
        >
          {destinationName(value)}
          <Icon name="chevronDown" size={12} className="text-ink-faint" />
        </button>
      )}
    </span>
  );
}

/**
 * Where the traveller arrives and leaves from: Tbilisi unless they change it.
 * Neither is a stop, so a trip that starts and finishes in Tbilisi to see
 * Sighnaghi is one place and two drives. Finishing where they started is the
 * usual case and the default; the second field is there when it is not.
 */
function EndpointsEditor({
  start,
  finish,
  onChange,
}: {
  start: string;
  finish: string;
  onChange: (patch: Pick<Constraints, "start" | "finish">) => void;
}) {
  const [separate, setSeparate] = useState(start !== finish);
  return (
    <>
      <EndpointField
        label="Start"
        value={start}
        onChange={(slug) =>
          onChange({ start: slug, finish: separate ? finish : slug })
        }
      />
      <Toggle
        on={!separate}
        onClick={() => {
          if (separate) onChange({ start, finish: start });
          setSeparate(!separate);
        }}
      >
        Finish where I start
      </Toggle>
      {separate ? (
        <EndpointField
          label="Finish"
          value={finish}
          onChange={(slug) => onChange({ start, finish: slug })}
        />
      ) : null}
    </>
  );
}

export function ConstraintCards({
  constraints: c,
  said,
  verdict,
  onChange: set,
  today,
}: {
  constraints: Constraints;
  /** Whether this request can be done at all, card by card. */
  verdict: Assessment;
  /** Whether a field was stated, as opposed to filled with a default. */
  said: (k: keyof Constraints) => boolean;
  onChange: (patch: Partial<Constraints>) => void;
  /** YYYY-MM-DD in Tbilisi: the earliest start date. */
  today: string;
}) {
  const [editing, setEditing] = useState<Field | null>(null);

  /** Red when it cannot be done; otherwise whose word the value is. */
  const standing = (key: keyof Constraints, judged?: Judgement): Standing =>
    judged?.level === "impossible"
      ? "impossible"
      : said(key)
        ? "said"
        : "assumed";
  /** The judgement when there is one to make, else what the card would say anyway. */
  const noted = (judged: Judgement, otherwise: string) =>
    judged.level === "ok" ? otherwise : judged.note;

  const people = c.party.adults + c.party.children;
  const cards: {
    field: Field;
    label: string;
    value: string;
    note: string;
    standing: Standing;
  }[] = [
    {
      field: "places",
      label: c.places.length === 1 ? "Place" : "Places",
      value: routeOf(c).map(destinationName).join(" → "),
      note: noted(
        verdict.places,
        !said("places")
          ? "Assumed — tap to choose"
          : `${
              c.start === c.finish
                ? `Start and finish in ${destinationName(c.start)}`
                : `Start in ${destinationName(c.start)}, finish in ${destinationName(c.finish)}`
            }${c.mustSee.length ? ` · seeing ${c.mustSee.map((s) => s.name).join(", ")}` : ""}`,
      ),
      standing:
        verdict.places.level === "impossible"
          ? "impossible"
          : said("places") || said("start") || said("finish")
            ? "said"
            : "assumed",
    },
    {
      field: "days",
      label: "Length",
      value: `${c.days} day${c.days === 1 ? "" : "s"}`,
      note: noted(
        verdict.days,
        `${said("days") ? "From" : "Assumed · from"} ${longDate(c.startDate)}${said("days") && !said("startDate") ? " · date assumed" : ""} · until ${c.dayEnds}`,
      ),
      standing: standing("days", verdict.days),
    },
    {
      field: "budget",
      label: "Budget",
      value: `€${c.budgetEur.toLocaleString("en-GB")}`,
      // The budget is always judged, whoever named the figure.
      note:
        said("budgetEur") || verdict.budget.level === "impossible"
          ? verdict.budget.note
          : `Assumed · ${verdict.budget.note.toLowerCase()}`,
      standing: standing("budgetEur", verdict.budget),
    },
    {
      field: "interests",
      label: "Interests",
      value: c.interests.length
        ? c.interests.map((i) => interestNames[i]).join(", ")
        : "A bit of everything",
      note: `${said("interests") ? "" : "Assumed · "}${c.mobility === "low" ? "gentle" : c.mobility === "high" ? "strenuous" : "moderate"} walking`,
      standing: standing("interests"),
    },
    {
      field: "party",
      label: "Travellers",
      value: `${people} ${people === 1 ? "person" : "people"}`,
      note: `${said("party") ? "" : "Assumed · "}${c.pace} pace`,
      standing: standing("party"),
    },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((card) => (
          <button
            key={card.field}
            type="button"
            onClick={() =>
              setEditing(editing === card.field ? null : card.field)
            }
            className="text-left"
          >
            <Card
              data-standing={card.standing}
              className={cx(
                "flex h-full flex-col gap-1.5 px-3.5 py-3 transition-colors hover:brightness-[0.97]",
                standings[card.standing].card,
                editing === card.field && "ring-2 ring-agent",
              )}
            >
              <Eyebrow className={standings[card.standing].label}>
                {card.label}
              </Eyebrow>
              <span className="text-small font-medium">{card.value}</span>
              <span
                className={cx(
                  "text-mini",
                  card.standing === "impossible"
                    ? "font-medium text-alert"
                    : "text-ink-muted",
                )}
              >
                {card.note}
              </span>
            </Card>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-mini text-ink-faint">
        {legend.map(([key, words]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className={cx(
                "size-2.5 rounded-[3px] border",
                standings[key].card,
              )}
            />
            {words}
          </span>
        ))}
      </div>

      {editing ? (
        <Card className="flex flex-wrap items-center gap-3 px-4 py-3">
          {editing === "places" ? (
            <>
              <span className="text-small text-ink-muted">Visit</span>
              <PlacesEditor
                places={c.places}
                sights={c.mustSee}
                onChange={set}
              />
              <EndpointsEditor
                start={c.start}
                finish={c.finish}
                onChange={set}
              />
            </>
          ) : null}
          {editing === "days" ? (
            <>
              <label className="flex items-center gap-2 text-small">
                Days
                <NumberField
                  min={1}
                  max={21}
                  value={c.days}
                  onChange={(days) => set({ days })}
                />
              </label>
              <label className="flex items-center gap-2 text-small">
                Starting
                <input
                  type="date"
                  min={today}
                  value={c.startDate}
                  onChange={(e) =>
                    e.target.value && set({ startDate: e.target.value })
                  }
                  className="h-9 rounded-control border border-control bg-surface px-2 text-small"
                />
              </label>
              <label className="flex items-center gap-2 text-small">
                Days end at
                <select
                  value={c.dayEnds}
                  onChange={(e) => set({ dayEnds: e.target.value })}
                  className={cx(selectClass, "h-9")}
                >
                  {dayEndChoices.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}
          {editing === "budget" ? (
            <>
              <label className="flex items-center gap-2 text-small">
                € for the whole trip, excluding flights
                <NumberField
                  min={0}
                  max={100_000}
                  step={50}
                  value={c.budgetEur}
                  onChange={(budgetEur) => set({ budgetEur })}
                  className="w-28"
                />
              </label>
              <span className="h-5 w-px bg-hairline" />
              <Toggle on={c.ownCar} onClick={() => set({ ownCar: !c.ownCar })}>
                We have our own car
              </Toggle>
              {/* Not a <label>: it would hand its clicks to the − button. */}
              <span className="flex items-center gap-2 text-small">
                Free nights with family or friends
                <NumberField
                  stepper
                  aria-label="free nights"
                  min={0}
                  max={c.days}
                  value={Math.min(c.freeNights, c.days)}
                  onChange={(freeNights) => set({ freeNights })}
                />
              </span>
            </>
          ) : null}
          {editing === "interests" ? (
            <>
              {interests.map((i) => (
                <Toggle
                  key={i}
                  on={c.interests.includes(i)}
                  onClick={() =>
                    set({
                      interests: c.interests.includes(i)
                        ? c.interests.filter((x) => x !== i)
                        : [...c.interests, i],
                    })
                  }
                >
                  {interestNames[i]}
                </Toggle>
              ))}
              <span className="h-5 w-px bg-hairline" />
              {(["low", "moderate", "high"] as const).map((m) => (
                <Toggle
                  key={m}
                  on={c.mobility === m}
                  onClick={() => set({ mobility: m })}
                >
                  {m === "low"
                    ? "Gentle walking"
                    : m === "high"
                      ? "Strenuous"
                      : "Moderate walking"}
                </Toggle>
              ))}
            </>
          ) : null}
          {editing === "party" ? (
            <>
              {/* Not a <label>: it would hand its clicks to the − button. */}
              <span className="flex items-center gap-2 text-small">
                Adults
                <NumberField
                  stepper
                  aria-label="adults"
                  min={1}
                  max={12}
                  value={c.party.adults}
                  onChange={(adults) => set({ party: { ...c.party, adults } })}
                />
              </span>
              <span className="flex items-center gap-2 text-small">
                Children
                <NumberField
                  stepper
                  aria-label="children"
                  min={0}
                  max={12}
                  value={c.party.children}
                  onChange={(children) =>
                    set({ party: { ...c.party, children } })
                  }
                />
              </span>
              <span className="h-5 w-px bg-hairline" />
              {(["relaxed", "moderate", "packed"] as const).map((p) => (
                <Toggle
                  key={p}
                  on={c.pace === p}
                  onClick={() => set({ pace: p })}
                >
                  {p[0].toUpperCase() + p.slice(1)}
                </Toggle>
              ))}
            </>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
