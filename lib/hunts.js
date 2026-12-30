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
    // "anywhere": watches filed in other categories; "collection": ones you
    // can collect near your postcode; "charity": charity listings
    scope: HUNT_SCOPES.includes(hunt.scope) ? hunt.scope : "watches",
    miles: PICKUP_MILES.includes(Number(hunt.miles)) ? Number(hunt.miles) : 25,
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

// A UK postcode, tidied: "sw1a 1aa" becomes "SW1A1AA", or null
export function cleanPostcode(value) {
  const text = String(value ?? "").toUpperCase().replace(/\s+/g, "");
  return /^[A-Z]{1,2}[0-9][0-9A-Z]?[0-9][A-Z]{2}$/.test(text) ? text : null;
}

export const PICKUP_MILES = [5, 10, 25, 50];

// The eBay Browse filter for listings you can collect within miles of a
// postcode, or null
export function pickupFilter(pickup) {
  const postcode = cleanPostcode(pickup?.postcode);
  if (!postcode) return null;
  const miles = PICKUP_MILES.includes(Number(pickup.miles)) ? Number(pickup.miles) : 25;
  return `deliveryOptions:{SELLER_ARRANGED_LOCAL_PICKUP},pickupCountry:GB,pickupPostalCode:${postcode},pickupRadius:${miles},pickupRadiusUnit:mi`;
}

// Where a hunt looks, besides the Watches category on eBay UK
export const HUNT_SCOPES = ["watches", "anywhere", "collection", "charity"];

// Query string for /api/scan
// deep reads up to 150 results per listing type, at more eBay calls
export function huntParams(hunt, { deep = false, postcode = null } = {}) {
  const params = new URLSearchParams({ brand: hunt.query, types: hunt.types.join(",") });
  if (hunt.minPrice) params.set("min", String(hunt.minPrice));
  if (hunt.maxPrice) params.set("max", String(hunt.maxPrice));
  if (hunt.condition !== "any") params.set("condition", hunt.condition);
  if (hunt.scope && hunt.scope !== "watches") params.set("scope", hunt.scope);
  if (hunt.scope === "collection") {
    params.set("miles", String(hunt.miles));
    if (cleanPostcode(postcode)) params.set("postcode", cleanPostcode(postcode));
  }
  if (deep) params.set("deep", "1");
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
  if (hunt.scope === "anywhere") parts.push("other categories");
  if (hunt.scope === "collection") parts.push(`collect within ${hunt.miles} miles`);
  if (hunt.scope === "charity") parts.push("charity listings");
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

// Auctions only count for an alert in their last few hours, when the bid
// is close to what the watch will go for
export const ALERT_AUCTION_HOURS = 3;

// What the scheduled alert check searches: your active hunts when you have
// any, otherwise your Top deals brands as before. Quick checks look at Buy
// It Now only, since auctions move slowly between checks.
export function alertTargets(savedHunts, brands, { quick = false } = {}) {
  const hunts = Array.isArray(savedHunts) ? cleanHunts(savedHunts).filter((hunt) => !hunt.paused) : [];
  if (!hunts.length) {
    return brands.map((brand) => ({ scope: brand, label: brand, brand, query: brand, types: ["BUY_IT_NOW"], range: {} }));
  }
  return hunts
    .map((hunt) => ({
      scope: `hunt:${hunt.id}`,
      label: hunt.name,
      brand: null,
      query: hunt.query,
      types: quick ? hunt.types.filter((type) => type === "BUY_IT_NOW") : hunt.types,
      range: {
        minPrice: hunt.minPrice ?? undefined,
        maxPrice: hunt.maxPrice ?? undefined,
        condition: hunt.condition,
        anyCategory: hunt.scope === "anywhere",
        charity: hunt.scope === "charity",
      },
      // Collection hunts need your postcode, which alerts don't have
      collection: hunt.scope === "collection",
    }))
    .filter((target) => target.types.length && !target.collection)
    .map(({ collection, ...target }) => target);
}

// Listings worth pricing for an alert: Buy It Now, and auctions near the end
export function alertCandidates(items, now = Date.now()) {
  return items.filter((item) => {
    if (item.listingType === "BUY_IT_NOW") return true;
    const left = (Date.parse(item.endTime) - now) / 3_600_000;
    return left > 0 && left <= ALERT_AUCTION_HOURS;
  });
}

// "Best deal": the auction ending within this many minutes that makes the
// most profit at its current bid
export const BEST_DEAL_MINUTES = 10;

// The most profitable auction ending soon, or null. Shaky estimates
// (status "check") and listings with no estimate are left out, since the
// point is to bid on it now. Returns { item, others } where others counts
// the other profitable auctions in the window.
export function bestEndingDeal(items, now = Date.now(), minutes = BEST_DEAL_MINUTES) {
  const candidates = items.filter((item) => {
    if (item.listingType === "BUY_IT_NOW" || !item.endTime) return false;
    const left = Date.parse(item.endTime) - now;
    return left > 0 && left <= minutes * 60_000 && item.profit > 0 && item.status !== "check";
  });
  if (!candidates.length) return null;
  const [item, ...rest] = [...candidates].sort((a, b) => b.profit - a.profit);
  return { item, others: rest.length };
}

// The next auction to end after now, for when nothing is in the window
export function nextEnding(items, now = Date.now()) {
  return (
    items
      .filter((item) => item.listingType !== "BUY_IT_NOW" && item.endTime && Date.parse(item.endTime) > now)
      .sort((a, b) => Date.parse(a.endTime) - Date.parse(b.endTime))[0] ?? null
  );
}
