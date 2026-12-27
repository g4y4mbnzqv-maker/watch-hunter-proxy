"use client";

import { useState } from "react";
import { MIN_RESULTS, bidSummary, settleBid } from "@/lib/bidLog";
import { useBids } from "../client/bids";
import { formatGbp } from "./format";

const day = (iso) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

// Your bids, how they went, and how far out the app's estimates run
export default function BidLog({ settings, onApplyPercent }) {
  const store = useBids();
  const [now] = useState(() => Date.now());
  if (!store) return null;
  const summary = bidSummary(store.bids, { now, resalePercent: settings.resalePercent });
  const total = summary.open.length + summary.awaiting.length + summary.settled.length;

  if (!total) {
    return (
      <p className="rounded-2xl bg-ink-800 p-5 text-sm text-zinc-400 ring-1 ring-white/[0.06]">
        No bids logged yet. Open an auction and tap "I bid on this" to note the most you bid. Once it ends, mark whether you won and the final price
        here. After {MIN_RESULTS} results, the app shows how far out its estimates run and suggests a better Expected sale price.
      </p>
    );
  }

  const remove = (id) =>
    store.setBids((bids) => {
      const next = { ...bids };
      delete next[id];
      return next;
    });

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Bids" value={total} />
        <Stat label="Won" value={summary.settled.length ? `${summary.won} of ${summary.settled.length}` : "–"} />
        <Stat label="Win rate" value={summary.winRate === null ? "–" : `${summary.winRate}%`} />
      </dl>

      {summary.accuracy && (
        <div className="rounded-2xl bg-ink-800 p-4 text-sm text-zinc-300 ring-1 ring-white/[0.06]">
          <p>
            Across {summary.accuracy.count} {summary.accuracy.count === 1 ? "auction" : "auctions"} priced from eBay asking prices, the final price was{" "}
            <span className="font-semibold text-zinc-100">
              {summary.accuracy.ratio === 1
                ? "the same as"
                : `${Math.abs(Math.round((summary.accuracy.ratio - 1) * 100))}% ${summary.accuracy.ratio < 1 ? "under" : "over"}`}
            </span>{" "}
            the app's resale estimate, at the middle.
          </p>
          {summary.suggestedPercent !== null && summary.suggestedPercent !== settings.resalePercent ? (
            <button
              type="button"
              onClick={() => onApplyPercent(summary.suggestedPercent)}
              className="mt-3 rounded-xl bg-lime-300 px-4 py-2 text-sm font-semibold text-lime-950 hover:bg-lime-200"
            >
              Set Expected sale price to {summary.suggestedPercent}% (now {settings.resalePercent}%)
            </button>
          ) : (
            summary.suggestedPercent === null && (
              <p className="mt-2 text-xs text-zinc-500">
                With {MIN_RESULTS} or more results, the app will suggest an Expected sale price to match.
              </p>
            )
          )}
        </div>
      )}

      {summary.awaiting.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-200">Ended: how did it go?</h3>
          <ul className="space-y-2">
            {summary.awaiting.map((entry) => (
              <Settle key={entry.itemId} entry={entry} onSettle={(outcome, price) => store.setBids((bids) => settleBid(bids, entry.itemId, outcome, price))} />
            ))}
          </ul>
        </section>
      )}

      {summary.open.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">Still running</h3>
          <ul className="space-y-2">
            {summary.open.map((entry) => (
              <Row key={entry.itemId} entry={entry} onRemove={() => remove(entry.itemId)}>
                Ends {day(entry.endTime)} · you bid up to {formatGbp(entry.maxBid)}
                {entry.lastBid ? ` · last seen at ${formatGbp(entry.lastBid)}` : ""}
              </Row>
            ))}
          </ul>
        </section>
      )}

      {summary.settled.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">Results</h3>
          <ul className="space-y-2">
            {[...summary.settled].sort((a, b) => Date.parse(b.endTime) - Date.parse(a.endTime)).map((entry) => (
              <Row key={entry.itemId} entry={entry} onRemove={() => remove(entry.itemId)}>
                <span className={entry.outcome === "won" ? "text-lime-300" : "text-zinc-400"}>{entry.outcome === "won" ? "Won" : "Lost"}</span>
                {entry.finalPrice ? ` at ${formatGbp(entry.finalPrice)}` : ""} · you bid up to {formatGbp(entry.maxBid)}
                {entry.resale ? ` · estimate ${formatGbp(entry.resale)}` : ""}
              </Row>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-ink-800 p-3 ring-1 ring-white/[0.06]">
      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-zinc-100">{value}</dd>
    </div>
  );
}

function Row({ entry, children, onRemove }) {
  return (
    <li className="flex items-start gap-3 rounded-xl bg-ink-800 p-3 ring-1 ring-white/[0.06]">
      <div className="min-w-0 flex-1">
        <a href={entry.url} target="_blank" rel="noopener noreferrer" className="line-clamp-1 text-sm text-zinc-100 hover:underline">
          {entry.title}
        </a>
        <p className="mt-0.5 text-xs text-zinc-500">{children}</p>
      </div>
      <button type="button" onClick={onRemove} aria-label={`Remove ${entry.title}`} className="text-xs text-zinc-500 hover:text-zinc-300">
        ✕
      </button>
    </li>
  );
}

function Settle({ entry, onSettle }) {
  const [price, setPrice] = useState(entry.lastBid ? String(entry.lastBid) : "");
  return (
    <li className="rounded-xl bg-ink-800 p-3 ring-1 ring-amber-300/25">
      <a href={entry.url} target="_blank" rel="noopener noreferrer" className="line-clamp-1 text-sm text-zinc-100 hover:underline">
        {entry.title}
      </a>
      <p className="mt-0.5 text-xs text-zinc-500">
        Ended {day(entry.endTime)} · you bid up to {formatGbp(entry.maxBid)}. Check the final price on eBay.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <label htmlFor={`final-${entry.itemId}`} className="text-zinc-400">
          Sold for £
        </label>
        <input
          id={`final-${entry.itemId}`}
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-20 rounded-lg bg-ink-950 px-2 py-1.5 text-zinc-100 ring-1 ring-white/10"
        />
        <button type="button" onClick={() => onSettle("won", price)} className="rounded-lg bg-lime-300 px-3 py-1.5 font-semibold text-lime-950">
          I won
        </button>
        <button type="button" onClick={() => onSettle("lost", price)} className="rounded-lg px-3 py-1.5 font-medium text-zinc-200 ring-1 ring-white/15">
          I lost
        </button>
      </div>
    </li>
  );
}
