// Your bids: what you bid, what the app thought the watch was worth, and
// how the auction went. Results show how far out the estimates run, and
// suggest an Expected sale price to match.

// Results needed before suggesting a new Expected sale price
export const MIN_RESULTS = 5;

export function addBid(log, item, maxBid, now = Date.now()) {
  return {
    ...(log ?? {}),
    [item.itemId]: {
      itemId: item.itemId,
      title: item.title,
      url: item.url,
      endTime: item.endTime ?? null,
      maxBid: Number(maxBid),
      resale: item.resale ?? null,
      resaleSource: item.resaleSource ?? null,
      lastBid: item.currentBid ?? null,
      bidAt: now,
      outcome: null,
      finalPrice: null,
    },
  };
}

export function settleBid(log, itemId, outcome, finalPrice) {
  const entry = log?.[itemId];
  if (!entry) return log;
  return { ...log, [itemId]: { ...entry, outcome, finalPrice: Number(finalPrice) || null } };
}

// Newer bid prices for open auctions, from a refresh
export function updateLastBids(log, items) {
  let next = log;
  for (const item of items) {
    const entry = next?.[item.itemId];
    if (entry && !entry.outcome && item.currentBid > 0 && item.currentBid !== entry.lastBid) next = { ...next, [item.itemId]: { ...entry, lastBid: item.currentBid } };
  }
  return next;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Bids waiting for a result (ended, not settled) and the record so far.
// accuracy compares each final price with the app's estimate: a ratio of
// 0.9 means watches went for 10% under the estimate.
export function bidSummary(log, { now = Date.now(), resalePercent = 85 } = {}) {
  const entries = Object.values(log ?? {});
  const ended = (entry) => entry.endTime && Date.parse(entry.endTime) <= now;
  const awaiting = entries.filter((entry) => !entry.outcome && ended(entry));
  const open = entries.filter((entry) => !entry.outcome && !ended(entry));
  const settled = entries.filter((entry) => entry.outcome);
  const won = settled.filter((entry) => entry.outcome === "won").length;
  // Only estimates from asking prices are adjusted by Expected sale price
  const priced = settled.filter((entry) => entry.finalPrice > 0 && entry.resale > 0 && entry.resaleSource === "comps");
  const ratio = priced.length ? median(priced.map((entry) => entry.finalPrice / entry.resale)) : null;
  return {
    open,
    awaiting,
    settled,
    won,
    winRate: settled.length ? Math.round((won / settled.length) * 100) : null,
    accuracy: ratio === null ? null : { ratio: Math.round(ratio * 100) / 100, count: priced.length },
    // Expected sale price that would have matched these results
    suggestedPercent: priced.length >= MIN_RESULTS ? Math.round(resalePercent * ratio) : null,
  };
}
