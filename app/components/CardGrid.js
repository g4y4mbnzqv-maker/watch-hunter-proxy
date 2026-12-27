"use client";

import { useEffect, useRef, useState } from "react";
import AuctionCard from "./AuctionCard";
import FeedCard from "./feed/FeedCard";
import Sheet from "./feed/Sheet";
import ModelHistory from "./feed/ModelHistory";

// Cards drawn at first, and added each time the end of the grid comes near
const PAGE_SIZE = 24;

// Compact cards a page at a time, with the full details in a sheet. Give it
// a new key to start again from the first page.
export default function CardGrid({ items, now, isSaved, onToggleSave, onSetResale, onLogPurchase }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const [openId, setOpenId] = useState(null);
  const sentinel = useRef(null);
  const more = items.length - shown;
  const open = openId ? items.find((item) => item.itemId === openId) : null;

  useEffect(() => {
    const target = sentinel.current;
    if (!target || more <= 0 || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setShown((count) => count + PAGE_SIZE);
      },
      // Start drawing the next page a little before it scrolls into view
      { rootMargin: "800px 0px" }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [more]);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.slice(0, shown).map((item) => (
          <FeedCard
            key={item.itemId}
            item={item}
            now={now}
            saved={isSaved(item.itemId)}
            onToggleSave={onToggleSave}
            onOpen={(entry) => setOpenId(entry.itemId)}
          />
        ))}
      </div>
      {more > 0 && (
        <div ref={sentinel} className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setShown((count) => count + PAGE_SIZE)}
            className="rounded-full px-4 py-2 text-sm font-medium text-zinc-300 ring-1 ring-white/10 hover:bg-white/5"
          >
            Show {Math.min(more, PAGE_SIZE)} more of {more}
          </button>
        </div>
      )}
      {open && (
        <Sheet title="Listing" wide onClose={() => setOpenId(null)}>
          <div className="pb-2">
            <AuctionCard item={open} now={now} saved={isSaved(open.itemId)} onToggleSave={onToggleSave} onSetResale={onSetResale} onLogPurchase={onLogPurchase} />
            <ModelHistory item={open} />
          </div>
        </Sheet>
      )}
    </>
  );
}
