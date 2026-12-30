"use client";

import { useMemo, useState } from "react";
import CardGrid from "./CardGrid";
import SwipeDeck from "./SwipeDeck";
import { EmptyState, Stat } from "./Placeholders";
import { formatGbp } from "./format";
import { SORTERS, endsWithin, hiddenNote } from "../client/listings";
import { MIN_PICKS, scoreFor } from "@/lib/forYou";

const VIEWS = [
  { key: "deals", label: "Deals" },
  { key: "soon", label: "Ending in 6h" },
  { key: "bin", label: "Buy It Now" },
  { key: "overlooked", label: "Overlooked" },
  { key: "all", label: "Everything" },
];

const SORTS = [
  { key: "ending", label: "Ending soonest" },
  { key: "profit", label: "Highest profit" },
  { key: "headroom", label: "Most headroom" },
  { key: "roi", label: "Best return" },
  { key: "forYou", label: "For you" },
];

const LAYOUTS = [
  { key: "cards", label: "Cards" },
  { key: "swipe", label: "Swipe" },
];

const IN_VIEW = {
  deals: (item) => item.status === "deal",
  soon: (item, now) => endsWithin(item, now, 6),
  bin: (item) => item.listingType === "BUY_IT_NOW",
  overlooked: (item) => item.overlooked?.length > 0,
  all: () => true,
};

// Stats, view tabs, sort and the cards for one scan
export default function Results({
  scanId,
  shown: kept,
  hidden,
  hiddenItems = [],
  taste,
  minProfit,
  maxBudget,
  view,
  onViewChange,
  sort,
  onSortChange,
  layout,
  onLayoutChange,
  now,
  isSaved,
  onToggleSave,
  onSetResale,
}) {
  // "Show hidden" adds the filtered-out listings back, each labelled with why
  const [showHidden, setShowHidden] = useState(false);
  const shown = useMemo(() => (showHidden ? [...kept, ...hiddenItems] : kept), [showHidden, kept, hiddenItems]);

  const stats = useMemo(() => {
    const priced = kept.filter((item) => item.profit !== null);
    // Rough estimates can't headline the best profit
    const best = priced
      .filter((item) => item.status !== "check")
      .reduce((top, item) => (top === null || item.profit > top.profit ? item : top), null);
    return { priced: priced.length, best: best?.profit ?? null };
  }, [kept]);

  const counts = useMemo(
    () => Object.fromEntries(VIEWS.map(({ key }) => [key, shown.filter((item) => IN_VIEW[key](item, now)).length])),
    [shown, now]
  );

  const visible = useMemo(
    () => {
      const inView = shown.filter((item) => IN_VIEW[view](item, now));
      if (sort !== "forYou" || !(taste?.count >= MIN_PICKS)) return inView.sort(SORTERS[sort === "forYou" ? "profit" : sort]);
      // Most like your picks first; profit breaks ties
      const scores = new Map(inView.map((item) => [item.itemId, scoreFor(item, taste)]));
      return inView.sort((a, b) => scores.get(b.itemId) - scores.get(a.itemId) || SORTERS.profit(a, b));
    },
    [shown, view, sort, now, taste]
  );

  return (
    <>
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Listings found"
          value={kept.length}
          note={hiddenNote([
            hidden.likelyFake > 0 && `${hidden.likelyFake} likely ${hidden.likelyFake === 1 ? "fake" : "fakes"}`,
            hidden.notForMe > 0 && `${hidden.notForMe} not for you`,
            hidden.avoided > 0 && `${hidden.avoided} from sellers you avoid`,
            hidden.risky > 0 && `${hidden.risky} from risky sellers`,
            hidden.overBudget > 0 && `${hidden.overBudget} over your ${formatGbp(maxBudget)} limit`,
            hidden.otherCondition > 0 && `${hidden.otherCondition} in other conditions`,
            hidden.notGuaranteed > 0 && `${hidden.notGuaranteed} without Authenticity Guarantee`,
            hidden.otherGender > 0 && `${hidden.otherGender} for the other gender`,
            hidden.otherMovement > 0 && `${hidden.otherMovement} with another movement`,
          ])}
        />
        <Stat label="With a resale estimate" value={stats.priced} />
        <Stat label={`Clearing ${formatGbp(minProfit)}`} value={counts.deals} accent={counts.deals > 0} />
        <Stat label="Best profit" value={formatGbp(stats.best)} accent={stats.best !== null && stats.best > 0} />
      </section>

      {hiddenItems.length > 0 && (
        <div className="-mt-3 mb-5">
          <button
            type="button"
            onClick={() => setShowHidden((current) => !current)}
            aria-pressed={showHidden}
            className="text-xs font-medium text-lime-300 hover:text-lime-200"
          >
            {showHidden
              ? `Hide the ${hiddenItems.length} filtered out again`
              : `Show the ${hiddenItems.length} hidden ${hiddenItems.length === 1 ? "listing" : "listings"}, with why`}
          </button>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
          {VIEWS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => onViewChange(option.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition ${
                view === option.key ? "bg-white text-zinc-950 ring-white" : "text-zinc-400 ring-white/10 hover:text-zinc-100"
              }`}
            >
              {option.label}
              <span className="ml-1.5 tabular-nums opacity-60">{counts[option.key]}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-full p-0.5 ring-1 ring-white/10" role="group" aria-label="Layout">
            {LAYOUTS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => onLayoutChange(option.key)}
                aria-pressed={layout === option.key}
                className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                  layout === option.key ? "bg-white/10 text-zinc-50" : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            className="rounded-full bg-ink-800/80 px-3.5 py-1.5 text-sm text-zinc-200 outline-none ring-1 ring-white/10"
          >
            {SORTS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {sort === "forYou" && (
        <p className="-mt-2 mb-4 text-xs text-zinc-500">
          {taste?.count >= MIN_PICKS
            ? `Ranked by the brands, prices and models you save and buy (${taste.count} picks${taste.price ? `, usually around ${formatGbp(taste.price)}` : ""}).`
            : `Save or log ${MIN_PICKS - (taste?.count ?? 0)} more ${MIN_PICKS - (taste?.count ?? 0) === 1 ? "watch" : "watches"} and this ranks listings by what you go for. Until then it sorts by profit.`}
        </p>
      )}

      {layout === "swipe" && visible.length > 0 ? (
        <SwipeDeck
          // A new scan, view or sort deals again from the top
          key={`${scanId}|${view}|${sort}`}
          items={visible}
          now={now}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          onSetResale={onSetResale}
          onShowCards={() => onLayoutChange("cards")}
        />
      ) : visible.length > 0 ? (
        <CardGrid
          // A new scan, view or sort starts again from the first page
          key={`${scanId}|${view}|${sort}`}
          items={visible}
          now={now}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          onSetResale={onSetResale}
        />
      ) : view === "deals" ? (
        <EmptyState
          title="Nothing clears your target profit right now."
          body="Try another brand, lower the target in Settings, or add your own resale values."
          action="Show everything"
          onAction={() => onViewChange("all")}
        />
      ) : (
        <EmptyState
          title="No listings match this view."
          body="Try another brand or view."
          action={view !== "all" ? "Show everything" : null}
          onAction={() => onViewChange("all")}
        />
      )}
    </>
  );
}
