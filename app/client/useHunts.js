"use client";

import { useEffect, useState } from "react";
import { runPool } from "./listings";
import { readJson } from "./readJson";
import { huntParams } from "@/lib/hunts";
import { trackListings } from "@/lib/relist";

// Hunts searched at once, to stay gentle on the eBay API
const CONCURRENCY = 2;
// The last run is shown again on reopening the app for this long
const LAST_RUN_MS = 12 * 60 * 60_000;
const LAST_RUN_KEY = "wh-last-hunt";
// Listings earlier runs found, so a new run can mark what's new
const SEEN_KEY = "wh-hunt-seen";
const MAX_SEEN = 3000;

function readSeen() {
  try {
    const list = JSON.parse(window.localStorage.getItem(SEEN_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeSeen(list) {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(list.slice(-MAX_SEEN)));
  } catch {
    // Storage full or blocked: listings just won't be marked new
  }
}

// Listings seen before, by seller and title, to spot relisted watches
const RELIST_KEY = "wh-relist";

function markRelisted(items, now) {
  try {
    const history = JSON.parse(window.localStorage.getItem(RELIST_KEY)) ?? {};
    const tracked = trackListings(history, items, now);
    window.localStorage.setItem(RELIST_KEY, JSON.stringify(tracked.history));
    return items.map((item) => (tracked.relisted[item.itemId] ? { ...item, relisted: tracked.relisted[item.itemId] } : item));
  } catch {
    return items;
  }
}

function remember(run) {
  try {
    window.localStorage.setItem(LAST_RUN_KEY, JSON.stringify(run));
  } catch {
    // Too big for storage, or storage blocked: the app works without it
  }
}

function recall() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(LAST_RUN_KEY));
    return saved && Date.now() - saved.ranAt < LAST_RUN_MS ? saved : null;
  } catch {
    return null;
  }
}

// Runs your hunts and keeps the listings found, each tagged with the hunts
// that found it
export function useHunts({ onLimitHit, onRan, postcode = null }) {
  const [results, setResults] = useState([]);
  const [ranAt, setRanAt] = useState(null);
  const [progress, setProgress] = useState(null);
  const [failures, setFailures] = useState([]);
  const [counts, setCounts] = useState({});

  useEffect(() => {
    const saved = recall();
    if (!saved) return;
    setResults(saved.results);
    setRanAt(saved.ranAt);
    setCounts(saved.counts ?? {});
  }, []);

  // deep reads up to 150 results a hunt; quick runs, such as Best deal
  // watch every few minutes, read the first 50 to save eBay calls
  async function run(hunts, { deep = false } = {}) {
    const active = hunts.filter((hunt) => !hunt.paused);
    if (!active.length) return;
    setProgress({ done: 0, total: active.length });
    setFailures([]);
    const found = new Map();
    const failed = [];
    const perHunt = {};
    let done = 0;
    let limited = false;

    await runPool(active, CONCURRENCY, async (hunt) => {
      try {
        if (limited) throw Object.assign(new Error("Not searched: eBay's daily limit"), { skipped: true });
        const res = await fetch(`/api/scan?${huntParams(hunt, { deep, postcode })}`);
        const data = await readJson(res);
        if (data.limitReached) onLimitHit?.();
        if (!res.ok || data.error) {
          throw Object.assign(new Error(data.message || `Search failed (${res.status})`), { limitReached: Boolean(data.limitReached) });
        }
        perHunt[hunt.id] = data.results.length;
        for (const item of data.results) {
          const existing = found.get(item.itemId);
          if (existing) existing.hunts.push(hunt.id);
          else found.set(item.itemId, { ...item, hunts: [hunt.id] });
        }
      } catch (err) {
        if (err.limitReached) limited = true;
        failed.push({ id: hunt.id, name: hunt.name, message: err.message });
      } finally {
        done += 1;
        setProgress({ done, total: active.length });
      }
    });

    // New since the last run, unless this is the first run, when
    // everything would be
    const seenList = readSeen();
    const seen = new Set(seenList);
    const now = Date.now();
    const combined = markRelisted(
      [...found.values()].map((item) => ({ ...item, isNew: seen.size > 0 && !seen.has(item.itemId) })),
      now
    );
    // A run where every hunt failed keeps the last results on screen
    if (failed.length < active.length) {
      setResults(combined);
      setRanAt(now);
      setCounts(perHunt);
      remember({ results: combined, ranAt: now, counts: perHunt });
      writeSeen([...seenList.filter((id) => !found.has(id)), ...found.keys()]);
    }
    setFailures(failed);
    setProgress(null);
    onRan?.();
  }

  return { results, ranAt, progress, failures, counts, run, running: Boolean(progress) };
}
