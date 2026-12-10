"use client";

import { useMemo, useState } from "react";
import { formatGbp, formatTimeLeft } from "./format";
import { readJson } from "../client/readJson";
import { lotCover, perWatch } from "@/lib/jobLots";

// Job lots on eBay UK: bundles of watches sold as one. Shows the price per
// watch, the brands the title names, and whether one watch the app can
// price would cover the lot on its own.
export default function JobLots({ settings, onBought, onLimitHit }) {
  const [state, setState] = useState(null);

  async function find() {
    setState({ loading: true });
    try {
      const res = await fetch("/api/joblots");
      const data = await readJson(res);
      if (data.limitReached) onLimitHit?.();
      if (!res.ok || data.error) throw new Error(data.message || `Job lot search failed (${res.status})`);
      setState({ lots: data.results, at: Date.now() });
    } catch (err) {
      setState({ error: err.message });
    }
  }

  const lots = useMemo(() => {
    if (!state?.lots) return [];
    const now = Date.now();
    return state.lots
      .filter((lot) => !lot.endTime || Date.parse(lot.endTime) > now)
      .map((lot) => ({ ...lot, each: perWatch(lot.totalCost, lot.count), cover: lotCover(lot, settings) }))
      .sort(
        (a, b) =>
          Number(Boolean(b.cover?.covers)) - Number(Boolean(a.cover?.covers)) ||
          (a.each ?? Infinity) - (b.each ?? Infinity) ||
          a.totalCost - b.totalCost
      );
  }, [state, settings]);

  return (
    <details className="mb-6 rounded-2xl bg-zinc-900/60 ring-1 ring-white/5 [&_summary::-webkit-details-marker]:hidden">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-zinc-200">
        Job lots
        <span className="ml-2 text-xs font-normal text-zinc-500">bundles of watches sold as one</span>
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm">
        <p className="text-xs text-zinc-400">
          Lots are hard to judge, so they often go cheap. The app shows the price per watch when the title gives a count, the
          brands it names, and whether one watch it can price would cover the whole lot.
        </p>
        <button
          type="button"
          onClick={find}
          disabled={state?.loading}
          className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-40"
        >
          {state?.loading ? "Searching…" : state?.lots ? "Search again" : "Find job lots"}
        </button>
        {state?.error && <p className="text-xs text-rose-300">{state.error}</p>}
        {state?.lots && !lots.length && <p className="text-xs text-zinc-400">No job lots on eBay UK right now.</p>}
        {lots.length > 0 && (
          <ul className="space-y-2">
            {lots.map((lot) => (
              <LotRow key={lot.itemId} lot={lot} onBought={onBought} />
            ))}
          </ul>
        )}
        {lots.length > 0 && (
          <p className="text-[11px] text-zinc-500">
            Counts and brands come from the title, so check the photos: sellers often leave the best watch out of the title, and
            "spares" lots may hold watches that need work. A covering watch uses your expected sale price, fees and postage.
          </p>
        )}
      </div>
    </details>
  );
}

function LotRow({ lot, onBought }) {
  const auction = lot.listingType === "AUCTION";
  const left = auction && lot.endTime ? formatTimeLeft(lot.endTime, Date.now()) : null;
  const model = lot.modelRef || lot.modelName;
  return (
    <li className={`flex gap-3 rounded-xl bg-black/30 p-2.5 ring-1 ${lot.cover?.covers ? "ring-emerald-400/40" : "ring-white/10"}`}>
      {lot.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={lot.image} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
      ) : (
        <div className="h-20 w-20 shrink-0 rounded-lg bg-zinc-800" />
      )}
      <div className="min-w-0 flex-1 text-xs">
        <p className="line-clamp-2 text-[13px] leading-snug text-zinc-100">{lot.title}</p>
        <p className="mt-1 text-zinc-300">
          <strong className="tabular-nums text-zinc-50">{formatGbp(lot.totalCost)}</strong>
          {lot.count ? (
            <>
              {" "}
              for {lot.count}, <span className="tabular-nums">{formatGbp(lot.each)}</span> each
            </>
          ) : (
            " · count not given"
          )}
          <span className="text-zinc-500">
            {" "}
            · {auction ? `auction${lot.bidCount ? `, ${lot.bidCount} ${lot.bidCount === 1 ? "bid" : "bids"}` : ""}${left ? `, ${left} left` : ""}` : "Buy It Now"}
          </span>
        </p>
        {(lot.brands.length > 0 || lot.spares) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {lot.brands.map((brand) => (
              <span key={brand} className="rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-emerald-300">
                {brand}
              </span>
            ))}
            {lot.spares && <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-amber-200">Spares or repairs</span>}
          </div>
        )}
        {model && lot.cover && (
          <p className={`mt-1 ${lot.cover.covers ? "text-emerald-300" : "text-zinc-400"}`}>
            {lot.cover.covers
              ? `The ${model} alone would sell for about ${formatGbp(lot.cover.resale)}, covering the lot.`
              : `The ${model} would sell for about ${formatGbp(lot.cover.resale)}.`}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap gap-3">
          <a href={lot.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200">
            View on eBay ↗
          </a>
          {onBought && (
            <button
              type="button"
              // A lot's figures aren't one watch's, so they stay out of the
              // sales log's check on your expected sale price
              onClick={() => onBought({ ...lot, comps: null, resale: null })}
              className="text-emerald-300 hover:text-emerald-200"
            >
              I bought it
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
