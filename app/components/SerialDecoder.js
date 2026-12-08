"use client";

import { useState } from "react";
import { decodeSerial } from "@/lib/seikoSerial";

const INPUT =
  "w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-zinc-100 outline-none ring-1 ring-white/10 focus:ring-emerald-400/50";

// When a Seiko was made, from the caseback. Works offline; nothing is sent.
export default function SerialDecoder() {
  const [serial, setSerial] = useState("");
  const [reference, setReference] = useState("");
  const result = serial.trim() ? decodeSerial(serial, { reference }) : null;

  return (
    <details className="mb-6 rounded-2xl bg-zinc-900/60 ring-1 ring-white/5 [&_summary::-webkit-details-marker]:hidden">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-zinc-200">
        When was this Seiko made?
        <span className="ml-2 text-xs font-normal text-zinc-500">from the caseback serial</span>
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

function listYears(years) {
  return years.length > 1 ? `${years.slice(0, -1).join(", ")} or ${years[years.length - 1]}` : String(years[0]);
}
