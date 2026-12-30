"use client";

import { memo } from "react";
import { formatGbp, formatTimeLeft, hoursLeft } from "../format";
import { overnightEnd } from "@/lib/overlooked";

const STATUS = {
  deal: { label: "Deal", chip: "bg-lime-300 text-lime-950", profit: "text-lime-300" },
  check: { label: "Check first", chip: "bg-amber-300 text-amber-950", profit: "text-amber-200" },
  thin: { label: "Thin", chip: "bg-white/10 text-zinc-200", profit: "text-zinc-200" },
  loss: { label: "Loss", chip: "bg-rose-400/20 text-rose-200", profit: "text-rose-300" },
  unknown: { label: "No estimate", chip: "bg-white/10 text-zinc-300", profit: "text-zinc-400" },
};

// One listing in the feed: photo, price, time left and the profit, with the
// full details a tap away
function FeedCard({ item, now, saved, opened, onToggleSave, onOpen, huntNames, onNotForMe }) {
  const style = STATUS[item.status] ?? STATUS.unknown;
  const isBuyItNow = item.listingType === "BUY_IT_NOW";
  const hours = hoursLeft(item.endTime, now);
  // Saved listings stay after they end or sell
  const ended = item.ended || (!isBuyItNow && hours <= 0);
  const urgent = !isBuyItNow && !ended && hours < 1;
  // Ends while most bidders sleep
  const overnight = !isBuyItNow && overnightEnd(item.endTime);
  // Other reasons fewer buyers may spot it: one photo, short title, typo
  const overlooked = (item.overlooked ?? []).filter((reason) => !reason.startsWith("it ends at"));

  return (
    <article className={`group relative flex min-w-0 gap-3 rounded-2xl bg-ink-800/80 ${opened && !item.isNew ? "opacity-60 hover:opacity-100" : ""} p-2.5 ring-1 ring-white/[0.06] transition hover:ring-white/15 sm:flex-col sm:p-0`}>
      {item.hiddenReason && (
        <p className="absolute -top-2 left-3 z-10 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
          Hidden: {item.hiddenReason}
        </p>
      )}
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-ink-700 sm:aspect-square sm:h-auto sm:w-full sm:rounded-b-none sm:rounded-t-2xl"
        aria-label={`Open ${item.title}`}
      >
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : (
          <span className="flex h-full items-center justify-center text-xs text-zinc-500">No photo</span>
        )}
        <span className={`absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${ended ? "bg-zinc-700 text-zinc-200" : style.chip}`}>
          {ended ? "Ended" : style.label}
        </span>
      </button>

      <div className="flex min-w-0 flex-1 flex-col sm:px-3.5 sm:pb-3.5">
        <button type="button" onClick={() => onOpen(item)} className="text-left">
          <h3 className="line-clamp-2 text-[14px] font-medium leading-snug text-zinc-100">{item.title}</h3>
        </button>

        {(item.isNew || item.relisted || item.fakeCheck?.level || overnight || overlooked.length > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {item.fakeCheck?.level === "likely" && (
              <Badge className="bg-rose-500/20 text-rose-100 ring-rose-400/40" title={item.fakeCheck.reasons.join("; ")}>
                Likely fake
              </Badge>
            )}
            {item.fakeCheck?.level === "check" && (
              <Badge className="bg-rose-400/10 text-rose-200 ring-rose-400/25" title={item.fakeCheck.reasons.join("; ")}>
                Check it's real
              </Badge>
            )}
            {item.isNew && <Badge className="bg-sky-400/15 text-sky-200 ring-sky-400/30">New</Badge>}
            {item.relisted && (
              <Badge className="bg-sky-400/10 text-sky-100 ring-sky-400/25" title="Back up after not selling, so the seller may take less">
                Relisted
              </Badge>
            )}
            {overnight && <Badge className="bg-violet-400/15 text-violet-200 ring-violet-400/30" title="Fewer people bid overnight">Ends {overnight}</Badge>}
            {overlooked.length > 0 && (
              <Badge className="bg-amber-400/10 text-amber-200 ring-amber-400/30" title={`Fewer buyers may spot it: ${overlooked.join(", ")}`}>
                Easy to miss
              </Badge>
            )}
          </div>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
          <span className="font-semibold tabular-nums text-zinc-100">{formatGbp(item.totalCost)}</span>
          <span>{isBuyItNow ? (item.bestOffer ? "Buy It Now · offers" : "Buy It Now") : `${item.bidCount} ${item.bidCount === 1 ? "bid" : "bids"}`}</span>
          {!isBuyItNow && !ended && (
            <span className={urgent ? "font-semibold text-amber-300" : ""}>{formatTimeLeft(item.endTime, now)}</span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0 flex-1">
            {item.profit !== null && item.status !== "check" ? (
              <>
                <div className={`text-xl font-bold tabular-nums leading-none ${style.profit}`}>
                  {item.profit > 0 ? "+" : ""}
                  {formatGbp(item.profit)}
                </div>
                <div className="mt-1 text-[11px] text-zinc-500">
                  resale {formatGbp(item.resale)}
                  {item.maxBid > 0 && !isBuyItNow && ` · bid to ${formatGbp(item.maxBid)}`}
                </div>
              </>
            ) : item.status === "check" ? (
              <div className="text-sm font-semibold text-amber-200">{item.tooCheap ? "Too cheap to trust" : "Estimate unsure"}</div>
            ) : (
              <div className="text-xs text-zinc-500">No price to compare</div>
            )}
            {huntNames?.length > 0 && <div className="mt-1 truncate text-[10px] uppercase tracking-wider text-zinc-500">{huntNames.join(" · ")}</div>}
          </div>
          {onNotForMe && (
            <button
              type="button"
              onClick={() => onNotForMe(item)}
              aria-label={`Not for me: hide ${item.title}`}
              title="Not for me: hide it from every hunt, relists included"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 ring-1 ring-white/15 transition hover:bg-white/5 hover:text-zinc-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleSave(item)}
            aria-pressed={saved}
            aria-label={saved ? "Remove from saved" : "Save"}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 transition ${
              saved ? "bg-lime-300 text-lime-950 ring-lime-200" : "text-zinc-300 ring-white/15 hover:bg-white/5"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 3h12v18l-6-4-6 4V3z" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  );
}

function Badge({ className, title, children }) {
  return (
    <span title={title} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${className}`}>
      {children}
    </span>
  );
}

export default memo(FeedCard);
