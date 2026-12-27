// Watches put back up after not selling, and sellers with more than one
// watch in your hunts. History is kept in the browser: a listing is known
// by its seller and tidied title, so a relist under a new item number is
// still recognised.

export const MAX_HISTORY = 2000;

export function listingKey(item) {
  const seller = item?.seller?.username;
  const title = String(item?.title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return seller && title ? `${seller.toLowerCase()}|${title}` : null;
}

// Adds what each listing tells us to the history. Returns the new history
// and, for listings that are a relist of one seen before, { [itemId]:
// { price, endedOn } } with the last price the earlier listing showed.
export function trackListings(history, items, now = Date.now()) {
  const next = { ...(history ?? {}) };
  const relisted = {};
  for (const item of items) {
    const key = listingKey(item);
    if (!key) continue;
    const before = next[key];
    if (before && before.itemId !== item.itemId && (!before.endTime || Date.parse(before.endTime) < now)) {
      relisted[item.itemId] = { price: before.price, endedOn: before.endTime ? before.endTime.slice(0, 10) : null };
    }
    next[key] = { itemId: item.itemId, price: item.totalCost, endTime: item.endTime ?? null, seenAt: now };
  }
  // Keep the newest entries only
  const entries = Object.entries(next);
  if (entries.length > MAX_HISTORY) {
    entries.sort((a, b) => b[1].seenAt - a[1].seenAt);
    return { history: Object.fromEntries(entries.slice(0, MAX_HISTORY)), relisted };
  }
  return { history: next, relisted };
}

// A first offer for a relisted Buy It Now watch: 15% under the asking price,
// never above your limit, rounded down to the pound
export function relistOffer(item) {
  if (item.listingType !== "BUY_IT_NOW" || !(item.currentBid > 0)) return null;
  const offer = Math.floor(item.currentBid * 0.85);
  return item.maxBid > 0 ? Math.min(offer, item.maxBid) : offer;
}

// How many listings each seller has among items: { [username]: count }
export function sellerCounts(items) {
  const counts = {};
  for (const item of items) {
    const name = item.seller?.username;
    if (name) counts[name] = (counts[name] ?? 0) + 1;
  }
  return counts;
}
