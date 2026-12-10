"use client";

import { useState } from "react";
import { decodeSerial } from "@/lib/seikoSerial";
import { ebaySearchLinks, pricingTitle, seikoModel } from "@/lib/seikoModels";
import { fetchPrices } from "../client/priceCheck";
import { formatGbp } from "./format";

const INPUT =
  "w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-zinc-100 outline-none ring-1 ring-white/10 focus:ring-emerald-400/50";

// When a Seiko was made, from the caseback. Works offline; nothing is sent.
export default function SerialDecoder() {
  const [serial, setSerial] = useState("");
  const [reference, setReference] = useState("");
  const result = serial.trim() ? decodeSerial(serial, { reference }) : null;
  const model = seikoModel(reference);

  return (
    <details className="mb-6 rounded-2xl bg-zinc-900/60 ring-1 ring-white/5 [&_summary::-webkit-details-marker]:hidden">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-zinc-200">
        Seiko caseback lookup
        <span className="ml-2 text-xs font-normal text-zinc-500">model, year made and price</span>
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Serial number</span>
            <input
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              placeholder="641234"
              autoComplete="off"
              autoCapitalize="characters"
              className={INPUT}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Caseback reference or model (optional)</span>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="6309-7040 or SKX007"
              autoComplete="off"
              autoCapitalize="characters"
              className={INPUT}
            />
          </label>
        </div>

        {model && <ModelCard key={model.ref} model={model} />}

        {result?.error && <p className="text-xs text-amber-200">{result.error}</p>}
        {result && !result.error && <Answer result={result} reference={reference} />}

        <p className="text-[11px] text-zinc-500">
          The first digit of the serial is the year and the second is the month (O, N and D for October to December). This
          works for most Seikos from the 1960s on. Production years for each calibre are approximate. A date that doesn't fit
          the seller's description is worth asking about.
        </p>
      </div>
    </details>
  );
}

function Answer({ result, reference }) {
  const { monthName, years, calibre, calibreInfo } = result;
  if (!years.length) {
    return (
      <p role="status" className="text-xs text-rose-300">
        No year fits: calibre {calibre} was made about {calibreInfo.from} to {calibreInfo.to ?? "now"}, and this serial says a year
        ending in a different digit. The caseback may have been swapped, or the serial misread.
      </p>
    );
  }
  return (
    <div role="status" className="rounded-xl bg-black/30 p-3 ring-1 ring-white/10">
      <p className="text-zinc-100">
        Made in <strong>{monthName}</strong>{" "}
        {years.length === 1 ? (
          <strong className="tabular-nums">{years[0]}</strong>
        ) : (
          <>
            of <strong className="tabular-nums">{listYears([...years].reverse())}</strong>
          </>
        )}
        .
      </p>
      {calibre ? (
        <p className="mt-1 text-xs text-zinc-400">
          Calibre {calibre} ({calibreInfo.label}), made about {calibreInfo.from} to {calibreInfo.to ?? "now"}.
        </p>
      ) : (
        <p className="mt-1 text-xs text-zinc-400">
          {reference.trim()
            ? "That calibre isn't in the app's list, so the decade can't be narrowed. "
            : "Add the reference from the caseback, such as 6309-7040, to narrow down the decade. "}
          The dial, hands and movement style usually settle it too.
        </p>
      )}
    </div>
  );
}

// The model a caseback reference belongs to, with today's prices and eBay
// searches for it
function ModelCard({ model }) {
  const [prices, setPrices] = useState(null);
  const links = ebaySearchLinks(model);

  async function check() {
    setPrices({ loading: true });
    try {
      const [stats] = await fetchPrices([pricingTitle(model)]);
      setPrices(stats ? { stats } : { none: true });
    } catch (err) {
      setPrices({ error: err.message });
    }
  }

  return (
    <div role="status" className="rounded-xl bg-emerald-400/5 p-3 text-xs ring-1 ring-emerald-400/20">
      <p className="text-sm text-zinc-100">
        {model.ref} is the Seiko <strong>{model.name}</strong>
      </p>
      <p className="mt-0.5 text-zinc-400">{model.kind[0].toUpperCase() + model.kind.slice(1)}.</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {!prices?.loading && (
          <button type="button" onClick={check} className="rounded-full px-3 py-1 font-semibold text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-400/10">
            {prices ? "Check again" : "Today's prices"}
          </button>
        )}
        <a href={links.forSale} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200">
          For sale on eBay ↗
        </a>
        <a href={links.sold} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200">
          Sold on eBay ↗
        </a>
      </div>
      {prices?.loading && <p className="mt-2 text-zinc-400">Checking eBay…</p>}
      {prices?.stats && (
        <p className="mt-2 text-zinc-200">
          Asking {formatGbp(prices.stats.low)} to {formatGbp(prices.stats.high)} across {prices.stats.count} pre-owned listings, median{" "}
          <strong className="tabular-nums">{formatGbp(prices.stats.median)}</strong>
          {prices.stats.savedAt ? ` (saved prices from ${new Date(prices.stats.savedAt).toLocaleDateString("en-GB")})` : ""}.
        </p>
      )}
      {prices?.none && <p className="mt-2 text-zinc-400">Too few listings right now to price it. Try the Sold link.</p>}
      {prices?.error && <p className="mt-2 text-rose-300">{prices.error}</p>}
    </div>
  );
}

function listYears(years) {
  return years.length > 1 ? `${years.slice(0, -1).join(", ")} or ${years[years.length - 1]}` : String(years[0]);
}
