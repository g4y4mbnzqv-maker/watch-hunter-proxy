"use client";

import { useEffect, useState } from "react";
import { runPool } from "./listings";
import { readJson } from "./readJson";
import { huntParams } from "@/lib/hunts";

// Hunts searched at once, to stay gentle on the eBay API
const CONCURRENCY = 2;
// The last run is shown again on reopening the app for this long
const LAST_RUN_MS = 12 * 60 * 60_000;
const LAST_RUN_KEY = "wh-last-hunt";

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
export function useHunts({ onLimitHit, onRan }) {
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

  async function run(hunts) {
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
        const res = await fetch(`/api/scan?${huntParams(hunt)}`);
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

    const combined = [...found.values()];
    const now = Date.now();
    // A run where every hunt failed keeps the last results on screen
    if (failed.length < active.length) {
      setResults(combined);
      setRanAt(now);
      setCounts(perHunt);
      remember({ results: combined, ranAt: now, counts: perHunt });
    }
    setFailures(failed);
    setProgress(null);
    onRan?.();
  }

  return { results, ranAt, progress, failures, counts, run, running: Boolean(progress) };
}
