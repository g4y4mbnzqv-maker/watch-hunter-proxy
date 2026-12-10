"use client";

import { extractModelRef, modelKey } from "@/lib/models";
import { extractModelName } from "@/lib/nicknames";
import { readJson } from "./readJson";

// Prices checked are kept in this browser by model, so a price check still
// answers with no signal (at a car boot, say), from the last prices seen
const SAVED_KEY = "wh-saved-prices";
// Models kept; the oldest go first
const MAX_SAVED = 300;
// Titles per request, matching MAX_TITLES in lib/priceCheck.js
const BATCH = 20;

// The model a title names, the same way scans group listings
export function titleModelKey(title) {
  const modelRef = extractModelRef(title);
  return modelKey({ modelRef, modelName: modelRef ? null : extractModelName(title) });
}

function readSaved() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SAVED_KEY));
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

function writeSaved(saved) {
  try {
    const entries = Object.entries(saved).sort((a, b) => b[1].savedAt - a[1].savedAt).slice(0, MAX_SAVED);
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Storage full or blocked: prices still work online
  }
}

function remember(titles, prices) {
  const saved = readSaved();
  const now = Date.now();
  titles.forEach((title, index) => {
    const key = titleModelKey(title);
    if (key && prices[index]) saved[key] = { stats: prices[index], savedAt: now };
  });
  writeSaved(saved);
}

// How many models have prices saved, and when the newest was saved
export function savedPricesSummary() {
  const entries = Object.values(readSaved());
  return { count: entries.length, newest: entries.reduce((top, entry) => Math.max(top, entry.savedAt), 0) || null };
}

async function fetchBatch(titles) {
  const res = await fetch("/api/comps", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titles }),
  });
  const data = await readJson(res);
  if (!res.ok || data.error) throw Object.assign(new Error(data.message || `Price check failed (${res.status})`), { server: true });
  return data.prices;
}

// Today's asking prices for each title, in order: stats or null each. With
// no connection, answers from saved prices, which carry savedAt.
export async function fetchPrices(titles) {
  let prices;
  try {
    prices = await fetchBatch(titles);
  } catch (err) {
    // The server answered with an error: that's not a lost signal
    if (err.server) throw err;
    const saved = readSaved();
    const fromSaved = titles.map((title) => {
      const entry = saved[titleModelKey(title)];
      return entry ? { ...entry.stats, savedAt: entry.savedAt } : null;
    });
    if (fromSaved.some(Boolean)) return fromSaved;
    throw new Error("No signal, and no saved prices for this model. Save prices before you go out, from Check a watch from another site.");
  }
  remember(titles, prices);
  return prices;
}

// Fetches and saves prices for a list of titles, 20 at a time. Returns how
// many models now have a saved price.
export async function savePricesForOffline(titles, onProgress) {
  const unique = [...new Map(titles.filter(Boolean).map((title) => [titleModelKey(title), title])).entries()]
    .filter(([key]) => key)
    .map(([, title]) => title);
  let priced = 0;
  for (let start = 0; start < unique.length; start += BATCH) {
    const batch = unique.slice(start, start + BATCH);
    const prices = await fetchBatch(batch);
    remember(batch, prices);
    priced += prices.filter(Boolean).length;
    onProgress?.({ done: Math.min(start + BATCH, unique.length), total: unique.length });
  }
  return { checked: unique.length, priced };
}
