"use client";

import { useState } from "react";
import Sheet from "./Sheet";
import { auctionCalendar, tonightsPlan } from "@/lib/ics";
import { formatGbp, formatTimeLeft } from "../format";

const HOURS = 12;
const time = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

// Profitable auctions ending in the next 12 hours, with limits, and a
// calendar file with a reminder 5 minutes before each one ends
export default function TonightPlan({ items, now, onOpen }) {
  const [open, setOpen] = useState(false);
  const plan = tonightsPlan(items, { hours: HOURS, now });
  if (!plan.length) return null;

  function download() {
    const blob = new Blob([auctionCalendar(plan, { now })], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "watch-hunter-auctions.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-5 flex w-full items-center justify-between gap-3 rounded-2xl bg-violet-400/10 p-4 text-left text-sm text-violet-100 ring-1 ring-violet-400/25 hover:bg-violet-400/15"
      >
        <span>
          <span className="font-semibold">Auction plan:</span> {plan.length} profitable {plan.length === 1 ? "auction ends" : "auctions end"} in the next{" "}
          {HOURS} hours, the first at {time(plan[0].endTime)}.
        </span>
        <span aria-hidden="true">›</span>
      </button>

      {open && (
        <Sheet title="Auction plan" onClose={() => setOpen(false)}>
          <p className="mb-3 text-sm text-zinc-400">
            Deals ending in the next {HOURS} hours, soonest first. Add them to your calendar for a reminder 5 minutes before each one ends.
          </p>
          <button type="button" onClick={download} className="mb-4 w-full rounded-xl bg-lime-300 py-2.5 text-sm font-semibold text-lime-950 hover:bg-lime-200">
            Add {plan.length} {plan.length === 1 ? "reminder" : "reminders"} to my calendar
          </button>
          <ol className="space-y-2">
            {plan.map((item) => (
              <li key={item.itemId}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpen(item.itemId);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl bg-ink-800 p-3 text-left ring-1 ring-white/[0.06] hover:bg-ink-700"
                >
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-sm font-semibold tabular-nums text-zinc-100">{time(item.endTime)}</span>
                    <span className="block text-[10px] text-zinc-500">{formatTimeLeft(item.endTime, now)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm text-zinc-100">{item.title}</span>
                    <span className="text-xs text-zinc-400">
                      Now {formatGbp(item.totalCost)}
                      {item.maxBid > 0 && ` · bid up to ${formatGbp(item.maxBid)}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-lime-300">+{formatGbp(item.profit)}</span>
                </button>
              </li>
            ))}
          </ol>
        </Sheet>
      )}
    </>
  );
}
