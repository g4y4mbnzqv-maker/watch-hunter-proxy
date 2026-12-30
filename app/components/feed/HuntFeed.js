"use client";

import { useEffect, useMemo, useState } from "react";
import FeedCard from "./FeedCard";
import Sheet from "./Sheet";
import HuntEditor from "./HuntEditor";
import FilterSheet from "./FilterSheet";
import AuctionCard from "../AuctionCard";
import SwipeDeck from "../SwipeDeck";
import AlertStrip from "./AlertStrip";
import ModelHistory from "./ModelHistory";
import TonightPlan from "./TonightPlan";
import { sellerCounts } from "@/lib/relist";
import { notify } from "../../client/listings";
import { BEST_DEAL_MINUTES, bestEndingDeal, feedSections, nextEnding, rankFeed } from "@/lib/hunts";
import { formatGbp, formatTimeLeft } from "../format";
import { useStoredState } from "../../client/hooks";
import { activeFilters } from "../../client/filters";

const PAGE = 24;
// Results newer than this are used as they are for Best deal; older ones
// are run again first, since bids move fast near the end
const FRESH_MS = 2 * 60_000;
// Listings you've opened, remembered so they fade on later runs
const MAX_OPENED = 1000;
// While Best deal watch is on, hunts run this often
const WATCH_EVERY_MS = 4 * 60_000;

// The home screen: your hunts, run together into one feed, best first
export default function HuntFeed({
  hunts,
  onHuntsChange,
  runner,
  shown,
  hiddenItems,
  filters,
  onFilterChange,
  onClearFilters,
  now,
  paused,
  isSaved,
  onToggleSave,
  onSetResale,
  onLogPurchase,
  onNotForMe,
  isNotForMe,
  deals,
  models,
  settings,
}) {
  const [huntFilter, setHuntFilter] = useState("all");
  const [showHidden, setShowHidden] = useState(false);
  const [editing, setEditing] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [openId, setOpenIdState] = useState(null);
  const [opened, setOpened] = useStoredState("wh-opened", []);
  const [layout, setLayout] = useStoredState("wh-feed-layout", "cards");
  const [newOnly, setNewOnly] = useState(false);
  const openedSet = useMemo(() => new Set(opened), [opened]);
  // Best deal: waiting on a fresh run, then the pick or why there's none
  const [bestPending, setBestPending] = useState(false);
  const [best, setBest] = useState(null);
  // Best deal watch: runs hunts every few minutes while the app is open and
  // buzzes when a profitable auction is within 10 minutes of ending
  const [watching, setWatching] = useState(false);
  const [buzzed, setBuzzed] = useState(() => new Set());
  const setOpenId = (id) => {
    setOpenIdState(id);
    if (id && !openedSet.has(id)) setOpened((list) => [...list.filter((entry) => entry !== id), id].slice(-MAX_OPENED));
  };

  const names = useMemo(() => Object.fromEntries(hunts.map((hunt) => [hunt.id, hunt.name])), [hunts]);
  const pool = showHidden ? [...shown, ...hiddenItems] : shown;
  const newCount = pool.filter((item) => item.isNew).length;
  const inHunt = (huntFilter === "all" ? pool : pool.filter((item) => item.hunts?.includes(huntFilter))).filter(
    (item) => !newOnly || item.isNew
  );
  const sections = useMemo(() => feedSections(inHunt), [inHunt]);
  const chips = activeFilters(filters);
  const open = openId ? pool.find((item) => item.itemId === openId) ?? [...shown, ...hiddenItems].find((item) => item.itemId === openId) : null;
  const activeHunts = hunts.filter((hunt) => !hunt.paused);
  const bySeller = useMemo(() => sellerCounts([...shown, ...hiddenItems]), [shown, hiddenItems]);

  async function toggleWatch() {
    if (watching) return setWatching(false);
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    setWatching(true);
    if (!runner.running && !(runner.ranAt && Date.now() - runner.ranAt < FRESH_MS)) runner.run(hunts);
  }

  // Runs hunts on a timer while watching and the app is on screen
  useEffect(() => {
    if (!watching || paused) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !runner.running) runner.run(hunts);
    }, WATCH_EVERY_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching, paused, hunts]);

  // After each run, buzz once for a new best deal in the window
  useEffect(() => {
    if (!watching || runner.running) return;
    const found = bestEndingDeal(shown, Date.now());
    if (!found || buzzed.has(found.item.itemId)) return;
    setBuzzed((current) => new Set(current).add(found.item.itemId));
    setBest({ itemId: found.item.itemId, others: found.others });
    setOpenId(found.item.itemId);
    if ("Notification" in window && Notification.permission === "granted") notify(found.item, Date.now(), { final: true });
    navigator.vibrate?.([200, 100, 200]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching, runner.ranAt, runner.running]);

  function pickBest() {
    const at = Date.now();
    const found = bestEndingDeal(shown, at);
    if (found) {
      setBest({ itemId: found.item.itemId, others: found.others });
      setOpenId(found.item.itemId);
      return;
    }
    const next = nextEnding(shown, at);
    setBest({
      none: true,
      message: next
        ? `No auction ending in the next ${BEST_DEAL_MINUTES} minutes makes a profit. The next to end is in ${formatTimeLeft(next.endTime, at)}: ${next.title}.`
        : `No auctions in your hunts end in the next ${BEST_DEAL_MINUTES} minutes.`,
    });
  }

  function findBest() {
    setBest(null);
    if (runner.ranAt && Date.now() - runner.ranAt < FRESH_MS) return pickBest();
    setBestPending(true);
    runner.run(hunts);
  }

  // Once the fresh run is in, pick from it
  useEffect(() => {
    if (!bestPending || runner.running) return;
    setBestPending(false);
    pickBest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bestPending, runner.running]);
  const hasRun = Boolean(runner.ranAt);

  return (
    <div>
      <section className="mb-5 rounded-3xl bg-gradient-to-br from-lime-300/[0.12] via-ink-800 to-ink-800 p-5 ring-1 ring-white/[0.06]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Your hunts</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {runner.running
                ? `Searching eBay: ${runner.progress.done} of ${runner.progress.total} hunts done`
                : hasRun
                ? `Last run ${ago(runner.ranAt, now)} · ${pool.length} ${pool.length === 1 ? "listing" : "listings"}`
                : `${activeHunts.length} ${activeHunts.length === 1 ? "hunt" : "hunts"} ready to run`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={runner.running || paused || !activeHunts.length}
              onClick={findBest}
              title={`The most profitable auction ending in the next ${BEST_DEAL_MINUTES} minutes`}
              className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-950 shadow-lg shadow-amber-300/10 hover:bg-amber-200 disabled:opacity-50"
            >
              {bestPending ? "Finding…" : `Best deal · ${BEST_DEAL_MINUTES} min`}
            </button>
            <button
              type="button"
              aria-pressed={watching}
              disabled={paused || !activeHunts.length}
              onClick={toggleWatch}
              title="Runs your hunts every 4 minutes while the app is open, and alerts you to a profitable auction ending within 10 minutes"
              className={`rounded-xl px-4 py-2.5 text-sm font-medium ring-1 disabled:opacity-50 ${
                watching ? "bg-amber-300/15 text-amber-100 ring-amber-300/40" : "text-zinc-200 ring-white/15 hover:bg-white/5"
              }`}
            >
              {watching ? "Watching ●" : "Watch for best deals"}
            </button>
            <button type="button" onClick={() => setEditing(true)} className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-200 ring-1 ring-white/15 hover:bg-white/5">
              Edit hunts
            </button>
            <button
              type="button"
              disabled={runner.running || paused || !activeHunts.length}
              onClick={() => runner.run(hunts, { deep: true })}
              className="rounded-xl bg-lime-300 px-5 py-2.5 text-sm font-semibold text-lime-950 shadow-lg shadow-lime-300/10 hover:bg-lime-200 disabled:opacity-50"
            >
              {runner.running ? "Running…" : hasRun ? "Run again" : "Run hunts"}
            </button>
          </div>
        </div>
        {runner.running && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-lime-300 transition-all" style={{ width: `${(runner.progress.done / runner.progress.total) * 100}%` }} />
          </div>
        )}
      </section>

      {best?.none && (
        <p className="mb-5 flex items-start justify-between gap-3 rounded-2xl bg-amber-300/10 p-4 text-sm text-amber-100 ring-1 ring-amber-300/30">
          <span>{best.message}</span>
          <button type="button" onClick={() => setBest(null)} aria-label="Dismiss" className="text-amber-200/70 hover:text-amber-100">
            ✕
          </button>
        </p>
      )}

      {watching && (
        <p className="mb-5 rounded-2xl bg-amber-300/10 p-3 text-xs text-amber-100 ring-1 ring-amber-300/30">
          Watching for best deals. Hunts run every 4 minutes while this screen is open, and you'll get an alert when a profitable auction is within{" "}
          {BEST_DEAL_MINUTES} minutes of ending. Keep the app open: phones pause it in the background.
        </p>
      )}

      <TonightPlan items={shown} now={now} onOpen={setOpenId} />

      <AlertStrip now={now} />

      {hunts.length > 0 && (
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <HuntChip on={huntFilter === "all"} onClick={() => setHuntFilter("all")}>
            All
          </HuntChip>
          {hunts.map((hunt) => (
            <HuntChip key={hunt.id} on={huntFilter === hunt.id} onClick={() => setHuntFilter(hunt.id)} muted={hunt.paused}>
              {hunt.name}
              {runner.counts[hunt.id] !== undefined && <span className="ml-1.5 tabular-nums opacity-60">{runner.counts[hunt.id]}</span>}
            </HuntChip>
          ))}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setFiltering(true)} className="flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-zinc-200 ring-1 ring-white/10 hover:bg-white/10">
          <FilterIcon /> Filters{chips.length > 0 && ` · ${chips.length}`}
        </button>
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => onFilterChange(chip.key, null)}
            className={`rounded-full px-3 py-1.5 text-xs ring-1 ${chip.soft ? "text-zinc-400 ring-white/10" : "bg-amber-300/10 text-amber-200 ring-amber-300/30"} hover:bg-white/5`}
            title="Turn this filter off"
          >
            {chip.label} ✕
          </button>
        ))}
        {newCount > 0 && (
          <button
            type="button"
            onClick={() => setNewOnly((value) => !value)}
            aria-pressed={newOnly}
            className={`rounded-full px-3 py-1.5 text-xs ring-1 ${newOnly ? "bg-sky-300 text-sky-950 ring-sky-200" : "text-sky-200 ring-sky-400/30 hover:bg-white/5"}`}
          >
            {newCount} new since last run
          </button>
        )}
        <div className="ml-auto flex rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/10">
          {[["cards", "Cards"], ["swipe", "Swipe"]].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setLayout(key)}
              aria-pressed={layout === key}
              className={`rounded-full px-3 py-1 text-xs font-medium ${layout === key ? "bg-white text-ink-950" : "text-zinc-400 hover:text-zinc-100"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {hiddenItems.length > 0 && (
          <button type="button" onClick={() => setShowHidden((value) => !value)} className="rounded-full px-3 py-1.5 text-xs text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline">
            {showHidden ? "Hide the filtered ones" : `${hiddenItems.length} hidden by filters · show`}
          </button>
        )}
      </div>

      {runner.failures.length > 0 && (
        <p className="mb-4 rounded-2xl bg-rose-500/10 p-3 text-sm text-rose-200 ring-1 ring-rose-400/30">
          Couldn't search {runner.failures.map((failure) => failure.name).join(", ")}: {runner.failures[0].message}
        </p>
      )}

      {hunts.length === 0 ? (
        <Empty title="No hunts yet" body="A hunt is a saved eBay search with a price range, such as Seiko automatic from £40 to £200." action="Add a hunt" onAction={() => setEditing(true)} />
      ) : !hasRun && !runner.running ? (
        <Empty title="Run your hunts to fill the feed" body="Every hunt is searched on eBay UK, priced against similar listings and recent auction results, and ranked best first." action="Run hunts" onAction={() => runner.run(hunts, { deep: true })} disabled={paused} />
      ) : runner.running && !pool.length ? (
        <Skeleton />
      ) : !inHunt.length ? (
        <Empty
          title={pool.length ? "Nothing from this hunt" : "Nothing found"}
          body={
            hiddenItems.length && !showHidden
              ? `${hiddenItems.length} listings are hidden by your filters. Clear a filter above to see them.`
              : "Try a wider price range or fewer words in the hunt."
          }
          action={chips.length ? "Clear filters" : "Edit hunts"}
          onAction={chips.length ? onClearFilters : () => setEditing(true)}
        />
      ) : layout === "swipe" ? (
        <SwipeDeck items={rankFeed(inHunt)} now={now} isSaved={isSaved} onToggleSave={onToggleSave} onSetResale={onSetResale} onShowCards={() => setLayout("cards")} />
      ) : (
        <>
          <Section title="Deals" note="Clear your minimum profit" items={sections.deals} now={now} names={names} isSaved={isSaved} opened={openedSet} onToggleSave={onToggleSave} onNotForMe={onNotForMe} onOpen={(item) => setOpenId(item.itemId)} />
          <Section title="Worth checking" note="Unsure estimates, or no price to compare" items={sections.check} now={now} names={names} isSaved={isSaved} opened={openedSet} onToggleSave={onToggleSave} onNotForMe={onNotForMe} onOpen={(item) => setOpenId(item.itemId)} />
          <Section title="Thin or a loss" note="At today's price" collapsed items={sections.rest} now={now} names={names} isSaved={isSaved} opened={openedSet} onToggleSave={onToggleSave} onNotForMe={onNotForMe} onOpen={(item) => setOpenId(item.itemId)} />
        </>
      )}

      {editing && (
        <Sheet title="Your hunts" onClose={() => setEditing(false)}>
          <HuntEditor hunts={hunts} onChange={onHuntsChange} deals={deals} models={models} settings={settings} />
        </Sheet>
      )}
      {filtering && (
        <Sheet title="Filters" onClose={() => setFiltering(false)}>
          <FilterSheet filters={filters} onChange={onFilterChange} onClear={onClearFilters} />
        </Sheet>
      )}
      {open && (
        <Sheet
          title={best?.itemId === open.itemId ? "Best deal" : "Listing"}
          wide
          onClose={() => {
            setOpenId(null);
            setBest(null);
          }}
        >
          <div className="pb-2">
            {best?.itemId === open.itemId && (
              <p className="mb-3 rounded-2xl bg-amber-300/10 p-3 text-sm text-amber-100 ring-1 ring-amber-300/30">
                The biggest profit at the current bid among auctions ending in the next {BEST_DEAL_MINUTES} minutes: {formatGbp(open.profit)}, ends in{" "}
                {formatTimeLeft(open.endTime, now)}.
                {best.others > 0 && ` ${best.others} more profitable ${best.others === 1 ? "auction ends" : "auctions end"} in that time.`} Bids rise near the end, so stay under Bid up to.
              </p>
            )}
            <AuctionCard
              item={open}
              now={now}
              saved={isSaved(open.itemId)}
              onToggleSave={onToggleSave}
              onSetResale={onSetResale}
              onLogPurchase={onLogPurchase}
              sellerCount={bySeller[open.seller?.username]}
            />
            {onNotForMe && (
              <button
                type="button"
                onClick={() => {
                  const hiding = !isNotForMe(open);
                  onNotForMe(open);
                  if (hiding) {
                    setOpenId(null);
                    setBest(null);
                  }
                }}
                className="mt-3 w-full rounded-xl py-2.5 text-sm font-medium text-zinc-300 ring-1 ring-white/15 hover:bg-white/5"
              >
                {isNotForMe(open) ? "Show it in my hunts again" : "Not for me: hide it from every hunt"}
              </button>
            )}
            <ModelHistory item={open} />
          </div>
        </Sheet>
      )}
    </div>
  );
}

function Section({ title, note, items, collapsed = false, ...card }) {
  const [limit, setLimit] = useState(collapsed ? 0 : PAGE);
  if (!items.length) return null;
  const visible = items.slice(0, limit);
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-white">
          {title} <span className="ml-1 text-sm font-normal tabular-nums text-zinc-500">{items.length}</span>
        </h2>
        <span className="text-xs text-zinc-500">{note}</span>
      </div>
      {visible.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((item) => (
            <FeedCard
              key={item.itemId}
              item={item}
              now={card.now}
              saved={card.isSaved(item.itemId)}
              opened={card.opened.has(item.itemId)}
              onToggleSave={card.onToggleSave}
              onOpen={card.onOpen}
              onNotForMe={card.onNotForMe}
              huntNames={(item.hunts ?? []).map((id) => card.names[id]).filter(Boolean)}
            />
          ))}
        </div>
      )}
      {items.length > limit && (
        <button type="button" onClick={() => setLimit((value) => value + PAGE)} className="mt-3 w-full rounded-2xl py-2.5 text-sm text-zinc-300 ring-1 ring-white/10 hover:bg-white/5">
          {limit === 0 ? `Show ${items.length}` : `Show more (${items.length - limit} left)`}
        </button>
      )}
    </section>
  );
}

function HuntChip({ on, muted, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition ${
        on ? "bg-white text-ink-950 ring-white" : `text-zinc-300 ring-white/10 hover:bg-white/5 ${muted ? "opacity-50" : ""}`
      }`}
    >
      {children}
    </button>
  );
}

function Empty({ title, body, action, onAction, disabled }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/10 px-6 py-12 text-center">
      <p className="text-base font-medium text-zinc-100">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">{body}</p>
      {action && (
        <button type="button" disabled={disabled} onClick={onAction} className="mt-5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-zinc-200 disabled:opacity-40">
          {action}
        </button>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-32 animate-pulse rounded-2xl bg-ink-800 sm:h-72" />
      ))}
    </div>
  );
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
    </svg>
  );
}

function ago(then, now) {
  const minutes = Math.max(Math.round((now - then) / 60_000), 0);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
}
