"use client";

import { useState } from "react";
import { addBid } from "@/lib/bidLog";
import { frankenChecks } from "@/lib/franken";
import { relistOffer } from "@/lib/relist";
import { elsewhereLinks } from "@/lib/elsewhere";
import { useBids } from "../client/bids";
import { formatGbp } from "./format";

// Work the listing says it needs, which the profit already allows for
export function ServiceNote({ costs }) {
  if (!costs?.items?.length) return null;
  return (
    <p className="-mt-1.5 text-[11px] text-zinc-500">
      The listing says it needs work: {costs.items.map((entry) => `${entry.label.toLowerCase()} ${formatGbp(entry.amount)}`).join(", ")}. The profit and
      bid limit allow for it. Change the costs in Settings.
    </p>
  );
}

export function RelistNote({ item }) {
  if (!item.relisted) return null;
  const offer = relistOffer(item);
  const { price, endedOn } = item.relisted;
  return (
    <p className="rounded-xl bg-sky-400/10 px-3 py-2 text-xs text-sky-100 ring-1 ring-sky-400/25">
      <span className="font-semibold">Relisted.</span> This seller had it up before
      {price ? ` at ${formatGbp(price)}` : ""}
      {endedOn ? `, ending ${new Date(endedOn).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}, and it didn't sell, so they may take less.
      {offer ? ` Try an offer of ${formatGbp(offer)}.` : " Fewer people may bid this time."}
    </p>
  );
}

export function SameSellerNote({ item, count }) {
  if (!(count > 1)) return null;
  return (
    <p className="rounded-xl bg-ink-800 px-3 py-2 text-xs text-zinc-300 ring-1 ring-white/[0.06]">
      {item.seller.username} has {count - 1} more {count === 2 ? "watch" : "watches"} in your hunts. If you buy more than one, ask them to combine the
      postage before you pay.
    </p>
  );
}

// What to check in the photos before bidding on a Seiko
export function FrankenChecks({ item }) {
  const [open, setOpen] = useState(false);
  const found = frankenChecks(item);
  if (!found) return null;
  return (
    <div className="rounded-xl bg-ink-800 text-xs ring-1 ring-white/[0.06]">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between px-3 py-2 text-left text-zinc-300">
        <span>
          <span className="font-semibold text-zinc-100">Seiko parts check</span>
          {found.modded ? ` · title says "${found.modded}"` : ": is it all original?"}
        </span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <ul className="space-y-1.5 px-3 pb-3 text-zinc-400">
          {found.modded && (
            <li className="text-amber-200">
              "{found.modded}" in the title means parts have been changed. Modded Seikos sell for less as originals and appeal to a different buyer, so
              price it as a mod.
            </li>
          )}
          {found.movement && <li className="text-zinc-200">{found.movement}</li>}
          {found.checks.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Note the most you bid, so the Bid log can track how it went
export function BidLogButton({ item }) {
  const store = useBids();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  if (!store || item.listingType === "BUY_IT_NOW" || !item.endTime) return null;
  const logged = store.bids[item.itemId];

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setAmount(logged ? String(logged.maxBid) : item.maxBid > 0 ? String(item.maxBid) : "");
          setEditing(true);
        }}
        className="self-start text-xs font-medium text-lime-300 hover:text-lime-200"
      >
        {logged ? `In your bid log at ${formatGbp(logged.maxBid)}: change` : "I bid on this: add to my bid log"}
      </button>
    );
  }

  return (
    <form
      className="flex items-center gap-2 text-xs"
      onSubmit={(e) => {
        e.preventDefault();
        const value = Number(amount);
        if (!(value > 0)) return;
        store.setBids((bids) => addBid(bids, item, value));
        setEditing(false);
      }}
    >
      <label className="text-zinc-400" htmlFor={`bid-${item.itemId}`}>
        Most I bid £
      </label>
      <input
        id={`bid-${item.itemId}`}
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="w-20 rounded-lg bg-ink-950 px-2 py-1.5 text-zinc-100 ring-1 ring-white/10"
        autoFocus
      />
      <button type="submit" className="rounded-lg bg-lime-300 px-3 py-1.5 font-semibold text-lime-950">
        Save
      </button>
      <button type="button" onClick={() => setEditing(false)} className="text-zinc-400">
        Cancel
      </button>
    </form>
  );
}

// The same watch searched on sites with no free API, with what you can pay
// there and still make your profit
export function ElsewhereLinks({ item }) {
  const links = elsewhereLinks(item);
  if (!links.length) return null;
  return (
    <div className="rounded-xl bg-ink-800 px-3 py-2.5 text-xs ring-1 ring-white/[0.06]">
      <p className="text-zinc-400">
        Look for one elsewhere
        {item.maxBid > 0 ? `: pay up to ${formatGbp(item.maxBid)} with postage to make your profit` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {links.map((link) => (
          <a
            key={link.name}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg px-2.5 py-1.5 font-medium text-zinc-200 ring-1 ring-white/10 hover:bg-white/5"
          >
            {link.name} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
