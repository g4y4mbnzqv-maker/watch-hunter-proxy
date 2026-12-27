// Hunts: the watches you're after, saved as searches. Each one has words
// to search for, an optional price range, auctions or Buy It Now or both,
// and an optional most you'd pay. eBay is asked for that price range, so a
// hunt for "Seiko" from £40 skips the £5 straps and broken watches that
// otherwise fill the first page of results.

export const MAX_HUNTS = 12;
export const HUNT_TYPES = ["AUCTION", "BUY_IT_NOW"];
export const HUNT_CONDITIONS = ["any", "used", "new"];
// Starter hunts begin above this, so cheap parts and straps stay out
export const STARTER_MIN_PRICE = 30;

function money(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
}

// One hunt as saved, tidied, or null when it has nothing to search for
export function cleanHunt(hunt) {
  const query = String(hunt?.query ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (!query) return null;
  let minPrice = money(hunt.minPrice);
  let maxPrice = money(hunt.maxPrice);
  if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  const types = (Array.isArray(hunt.types) ? hunt.types : HUNT_TYPES).filter((type) => HUNT_TYPES.includes(type));
  return {
    id: String(hunt.id ?? query.toLowerCase()),
    name: String(hunt.name ?? "").trim().slice(0, 40) || query,
    query,
    minPrice,
    maxPrice,
    types: types.length ? [...new Set(types)] : [...HUNT_TYPES],
    condition: HUNT_CONDITIONS.includes(hunt.condition) ? hunt.condition : "any",
    // The most you'd pay, postage included, for alerts; null for none
    maxPay: money(hunt.maxPay),
    paused: Boolean(hunt.paused),
  };
}

export function cleanHunts(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const kept = [];
  for (const raw of list) {
    const hunt = cleanHunt(raw);
    if (!hunt || seen.has(hunt.id)) continue;
    seen.add(hunt.id);
    kept.push(hunt);
  }
  return kept.slice(0, MAX_HUNTS);
}

// Hunts to start with, from the wanted list and the brands you scan, for
// anyone who has none yet
export function starterHunts({ wanted = [], topBrands = [] } = {}) {
  const fromWanted = wanted.map((want) => ({
    id: `wanted-${String(want.query).toLowerCase()}`,
    query: want.query,
    maxPrice: want.maxPrice,
    maxPay: want.maxPrice,
  }));
  const fromBrands = topBrands.slice(0, 6).map((brand) => ({
    id: `brand-${String(brand).toLowerCase()}`,
    query: brand,
    minPrice: STARTER_MIN_PRICE,
  }));
  return cleanHunts([...fromWanted, ...fromBrands]);
}

// The price part of an eBay Browse filter, or null for any price
export function priceFilter({ minPrice, maxPrice } = {}) {
  const min = money(minPrice);
  const max = money(maxPrice);
  if (!min && !max) return null;
  return `price:[${min ?? ""}..${max ?? ""}],priceCurrency:GBP`;
}

// The condition part of an eBay Browse filter, or null for any condition
export function conditionFilter(condition) {
  if (condition === "used") return "conditions:{USED}";
  if (condition === "new") return "conditions:{NEW}";
  return null;
}

// Query string for /api/scan
export function huntParams(hunt) {
  const params = new URLSearchParams({ brand: hunt.query, types: hunt.types.join(",") });
  if (hunt.minPrice) params.set("min", String(hunt.minPrice));
  if (hunt.maxPrice) params.set("max", String(hunt.maxPrice));
  if (hunt.condition !== "any") params.set("condition", hunt.condition);
  return params;
}

// "£40 to £200 · auctions · used"
export function huntSummary(hunt) {
  const parts = [];
  if (hunt.minPrice && hunt.maxPrice) parts.push(`£${hunt.minPrice} to £${hunt.maxPrice}`);
  else if (hunt.minPrice) parts.push(`from £${hunt.minPrice}`);
  else if (hunt.maxPrice) parts.push(`up to £${hunt.maxPrice}`);
  else parts.push("any price");
  if (hunt.types.length === 1) parts.push(hunt.types[0] === "AUCTION" ? "auctions" : "Buy It Now");
  if (hunt.condition !== "any") parts.push(hunt.condition);
  if (hunt.maxPay) parts.push(`alert under £${hunt.maxPay}`);
  return parts.join(" · ");
}

// The wanted list the alert check reads, with each hunt that has a most
// you'd pay added or updated. Entries you added yourself are kept.
export function wantedWithHunts(wanted, hunts) {
  const fromHunts = hunts
    .filter((hunt) => hunt.maxPay && !hunt.paused)
    .map((hunt) => ({ id: `hunt-${hunt.id}`, query: hunt.query, maxPrice: hunt.maxPay }));
  const own = (wanted ?? []).filter((want) => !String(want.id ?? "").startsWith("hunt-"));
  const ownQueries = new Set(own.map((want) => String(want.query).toLowerCase()));
  return [...own, ...fromHunts.filter((want) => !ownQueries.has(want.query.toLowerCase()))];
}

// Best first: deals by profit, then ones to check, then listings with no
// estimate, then thin margins and losses
const RANK = { deal: 0, check: 1, unknown: 2, thin: 3, loss: 4 };
export function rankFeed(items) {
  return [...items].sort((a, b) => {
    const byStatus = (RANK[a.status] ?? 5) - (RANK[b.status] ?? 5);
    if (byStatus) return byStatus;
    return (b.profit ?? -Infinity) - (a.profit ?? -Infinity) || (a.hoursLeft ?? 0) - (b.hoursLeft ?? 0);
  });
}

// Groups for the feed
export function feedSections(items) {
  const ranked = rankFeed(items);
  return {
    deals: ranked.filter((item) => item.status === "deal"),
    check: ranked.filter((item) => item.status === "check" || item.status === "unknown"),
    rest: ranked.filter((item) => item.status === "thin" || item.status === "loss"),
  };
}
