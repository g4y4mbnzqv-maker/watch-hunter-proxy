"use client";

import CardGrid from "./CardGrid";
import WantedList from "./WantedList";
import { EmptyState, Notice } from "./Placeholders";
import { useSellerNotes } from "../client/sellerNotes";
import { MAX_FOLLOWED, followedSellers, sellerSearchUrl } from "@/lib/sellerNotes";

export default function Watchlist({ watch, items = watch.items, now, paused, onSetResale, onFindDeals, onLogPurchase, wanted, onWantedChange }) {
  const wantedList = (
    <>
      <WantedList wanted={wanted} onChange={onWantedChange} now={now} paused={paused} />
      <FollowedSellers />
    </>
  );
  if (!items.length) {
    return (
      <>
        {wantedList}
        <EmptyState
          title="Your watchlist is empty."
          body="Tap the bookmark on any listing to save it here."
          action="Find deals"
          onAction={onFindDeals}
        />
      </>
    );
  }

  return (
    <section>
      {wantedList}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-400">
          {watch.refreshing
            ? "Checking eBay for the latest bids…"
            : watch.refreshedAt
            ? `Bids updated ${new Date(watch.refreshedAt).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })}`
            : "Showing bids from when you saved each listing"}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={watch.alertsOn ? watch.disableAlerts : watch.enableAlerts}
            aria-pressed={watch.alertsOn}
            className={`rounded-full px-3.5 py-2 text-sm font-medium ring-1 transition ${
              watch.alertsOn
                ? "bg-emerald-400/15 text-emerald-300 ring-emerald-400/40"
                : "text-zinc-300 ring-white/10 hover:bg-white/5"
            }`}
          >
            {watch.alertsOn ? "Alerts on" : "Alert me 10 min before"}
          </button>
          {watch.endedCount > 0 && (
            <button
              type="button"
              onClick={watch.clearEnded}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-zinc-300 ring-1 ring-white/10 hover:bg-white/5"
            >
              Clear {watch.endedCount} ended
            </button>
          )}
          <button
            type="button"
            onClick={watch.refresh}
            disabled={watch.refreshing || paused}
            className="rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-60"
          >
            {watch.refreshing ? "Refreshing…" : "Refresh bids"}
          </button>
        </div>
      </div>

      {watch.alertNote && <Notice>{watch.alertNote}</Notice>}
      {watch.refreshError && (
        <Notice tone="rose">Couldn't refresh from eBay: {watch.refreshError}</Notice>
      )}

      <CardGrid
        items={items}
        now={now}
        isSaved={() => true}
        onToggleSave={watch.toggleSave}
        onSetResale={onSetResale}
        onLogPurchase={onLogPurchase}
      />
    </section>
  );
}

// Sellers you follow: deal alerts tell you when they list a new watch
function FollowedSellers() {
  const { notes, setFollow } = useSellerNotes();
  const sellers = followedSellers(notes);
  if (!sellers.length) return null;
  return (
    <section className="mb-6 rounded-2xl bg-zinc-900/60 p-4 text-xs text-zinc-400 ring-1 ring-white/5">
      <h2 className="text-sm font-medium text-zinc-100">
        Sellers you follow <span className="font-normal text-zinc-500">{sellers.length} of {MAX_FOLLOWED}</span>
      </h2>
      <p className="mt-0.5">With deal alerts on, your phone gets an alert when one of these lists a watch.</p>
      <ul className="mt-2 space-y-1.5">
        {sellers.map((seller) => (
          <li key={seller.key} className="flex items-center justify-between gap-3">
            <a href={sellerSearchUrl(seller.name)} target="_blank" rel="noopener noreferrer" className="truncate text-sky-300 hover:text-sky-200">
              {seller.name} ↗
            </a>
            <button type="button" onClick={() => setFollow(seller.name, false)} className="shrink-0 text-zinc-500 hover:text-rose-300">
              Unfollow
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
