import { conditionFilter, pickupFilter, priceFilter } from "./hunts";
import { extractModelRef, sameModel, baseModel } from "./models";
import { misspelling, typoQuery } from "./overlooked";
import { extractModelName } from "./nicknames";
import { caseDetails, detailsMatch, isLadies } from "./caseDetails";
import { movementsClash } from "./movement";
import { EUROPE_COUNTRIES, withImportCosts } from "./europe";
import { JOB_LOT_QUERIES, isJobLot } from "./jobLots";
import { COMPS_STORE_MS, readComps, saveComps } from "./compsStore";
import { searchQuery } from "./brands";

const TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token";
const SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search";
const ITEM_URL = "https://api.ebay.com/buy/browse/v1/item/";
const IMAGE_SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search_by_image";
// Photos are only fetched from eBay's own image server
const IMAGE_HOST = "i.ebayimg.com";
// Photos larger than this aren't sent to the image search
const MAX_IMAGE_BYTES = 2_000_000;
const RATE_LIMIT_URL = "https://api.ebay.com/developer/analytics/v1_beta/rate_limit/";
const TAXONOMY_URL = "https://api.ebay.com/commerce/taxonomy/v1/";
const SCOPE = "https://api.ebay.com/oauth/api_scope";

// Titles matching any of these are parts, accessories or non-working watches
const JUNK_PATTERNS = [
  /\bfor parts\b/i,
  /\bparts only\b/i,
  /\bspares\b/i,
  /\brepairs?\b/i,
  /\bnot working\b/i,
  /\bnon[- ]?working\b/i,
  /\bbox only\b/i,
  /\bempty box\b/i,
  /\bstrap only\b/i,
  /\bwatch strap\b/i,
  /\breplacement strap\b/i,
  /\bbracelet only\b/i,
  /\bdial only\b/i,
  /\bmovement only\b/i,
  /\bcase only\b/i,
  /\bcrystal only\b/i,
  /\bbezel insert\b/i,
  /\bmanual only\b/i,
];

// Titles matching any of these are fakes or lookalikes of another brand's
// watch. They are always dropped, from auctions and from resale prices.
const REPLICA_PATTERNS = [
  /\bhomage\b/i,
  /\breplica\b/i,
  /\bfake\b/i,
  /\bcopy\b(?! of)/i,
  /\bclone\b/i,
  /\bnot genuine\b/i,
  /\bunbranded\b/i,
  /\b1:1\b/,
  /\bAAA\b/,
  // "Rolex style", "Submariner-inspired" and similar
  /\b(rolex|omega|cartier|patek|audemars|submariner|daytona|datejust|gmt|seamaster|speedmaster|nautilus|royal oak)[- ](style|inspired)\b/i,
];

// Usage figures are reused for this long, so the counter adds few calls
const USAGE_CACHE_MS = 30_000;
// eBay's category for wristwatches rarely changes, so look it up daily, and
// retry sooner if the lookup failed
const CATEGORY_CACHE_MS = 24 * 60 * 60_000;
const CATEGORY_RETRY_MS = 10 * 60_000;

// Repeat scans of the same brand within this window reuse the last response
const SEARCH_CACHE_MS = 60_000;
// Asking prices move slowly, so comparables are kept for longer
const COMPS_CACHE_MS = COMPS_STORE_MS;
// Fewer listings than this is too thin to estimate a price from
const MIN_COMPS = 3;
// Asking prices more than this many times above or below the median are
// ignored, so a few silly or special listings can't skew the estimate
const OUTLIER_FACTOR = 2.5;
// Photos kept per listing for the gallery
const MAX_IMAGES = 12;
// eBay's buying option for each listing type the app shows
const LISTING_TYPES = {
  AUCTION: { filter: "AUCTION", sort: "endingSoonest" },
  // Newest first, since an underpriced listing rarely lasts
  BUY_IT_NOW: { filter: "FIXED_PRICE", sort: "newlyListed" },
};
// Parallel comparables lookups per scan
const COMPS_CONCURRENCY = 6;
// Parallel item lookups when refreshing the watchlist
const ITEM_CONCURRENCY = 5;

let cachedToken = null;
// Requests already under way, so parallel callers share one eBay call
let tokenInFlight = null;
let categoryInFlight = null;
const compsInFlight = new Map();
let cachedUsage = null;
let cachedCategory = null;
const searchCache = new Map();
const compsCache = new Map();

async function getAccessToken() {
  // Refresh a minute early so a token never expires mid-request
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }
  tokenInFlight ??= requestAccessToken().finally(() => {
    tokenInFlight = null;
  });
  return tokenInFlight;
}

async function requestAccessToken() {
  const clientId = process.env.EBAY_CLIENT_ID;
  const clientSecret = process.env.EBAY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new EbayError(
      "EBAY_CLIENT_ID and EBAY_CLIENT_SECRET must be set",
      500
    );
  }

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64"
  );

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: SCOPE,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw await ebayFailure(res, "token request");
  }

  const data = await res.json();

  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  return cachedToken.value;
}

const BROWSE_HEADERS = {
  "X-EBAY-C-MARKETPLACE-ID": "EBAY_GB",
  "X-EBAY-C-ENDUSERCTX": "contextualLocation=country%3DGB",
};

async function browseSearch(params) {
  return (await browsePage(params)).items;
}

async function browsePage(params, { anyCategory = false } = {}) {
  const token = await getAccessToken();

  const url = new URL(SEARCH_URL);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, key === "q" ? searchQuery(value) : value);
  }
  // Every search is for watches, so keep out cars, parts and anything else
  // that shares a brand name, such as a Vauxhall Omega
  const categoryId = anyCategory ? null : await getWatchCategoryId();
  if (categoryId) url.searchParams.set("category_ids", categoryId);

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}`, ...BROWSE_HEADERS },
    cache: "no-store",
  });

  if (!res.ok) {
    throw await ebayFailure(res, "search");
  }

  const data = await res.json();
  // total is how many listings match in all, beyond the page returned
  return { items: data.itemSummaries || [], total: data.total ?? 0 };
}

// Finds eBay UK's Wristwatches category through the Taxonomy API, so the ID
// is never guessed. Returns the category ID, or null if eBay doesn't answer,
// in which case searches run without it and isWatchListing still filters.
export async function getWatchCategoryId() {
  if (cachedCategory && cachedCategory.expiresAt > Date.now()) return cachedCategory.id;
  categoryInFlight ??= lookUpWatchCategory().finally(() => {
    categoryInFlight = null;
  });
  return categoryInFlight;
}

async function lookUpWatchCategory() {
  let id = null;
  try {
    const token = await getAccessToken();
    const headers = { Authorization: `Bearer ${token}` };

    const treeRes = await fetch(
      `${TAXONOMY_URL}get_default_category_tree_id?marketplace_id=EBAY_GB`,
      { headers, cache: "no-store" }
    );
    if (!treeRes.ok) throw new Error(`category tree lookup failed (${treeRes.status})`);
    const { categoryTreeId } = await treeRes.json();

    const suggestRes = await fetch(
      `${TAXONOMY_URL}category_tree/${categoryTreeId}/get_category_suggestions?q=wristwatch`,
      { headers, cache: "no-store" }
    );
    if (!suggestRes.ok) throw new Error(`category suggestions failed (${suggestRes.status})`);
    const { categorySuggestions = [] } = await suggestRes.json();

    const match = categorySuggestions.find((suggestion) =>
      /^wrist ?watches$/i.test(suggestion.category?.categoryName ?? "")
    );
    id = match?.category?.categoryId ?? null;
  } catch (err) {
    console.error("Couldn't find eBay's wristwatch category:", err.message);
  }

  cachedCategory = { id, expiresAt: Date.now() + (id ? CATEGORY_CACHE_MS : CATEGORY_RETRY_MS) };
  return id;
}

// Backup to the category filter: drops listings eBay files under no watch
// category at all. Listings without category details are kept.
export function isWatchListing(item) {
  const names = (item.categories || []).map((category) => category.categoryName || "");
  return !names.length || names.some((name) => /watch/i.test(name));
}

// Searches one brand for auctions, Buy It Now listings or both. Returns
// { items, stats }, where stats explains what happened to eBay's results so
// an empty scan can say why: { auctionsOnEbay, buyItNowOnEbay, checked,
// notWatches, outsideUk, replicas, junk, shown }. auctionsOnEbay is null
// when auctions weren't searched. buyItNowOnEbay comes from the Buy It Now
// search when there is one, or from a one-result count when nothing else is
// left to show, and is null otherwise.
export async function searchListings(
  brand,
  {
    includeJunk = false,
    types = ["AUCTION"],
    typos: withTypos = true,
    minPrice,
    maxPrice,
    condition,
    pages = 1,
    anyCategory = false,
    pickup = null,
    charity = false,
  } = {}
) {
  const query = brand.toLowerCase();
  const typos = withTypos ? typoQuery(query) : null;
  // A hunt's price range, condition and where it looks, asked of eBay so the
  // page of results is the watches you want
  const extra = [priceFilter({ minPrice, maxPrice }), conditionFilter(condition), pickupFilter(pickup), charity ? "charityOnly:true" : null]
    .filter(Boolean)
    .join(",");
  // Deeper hunts also read newly listed auctions, which ending-soonest
  // pages reach only days later
  const primary = types.map((type) => fetchPages(query, type, extra, pages, { anyCategory }));
  const newest = pages > 1 && types.includes("AUCTION") ? [fetchListings(query, "AUCTION", extra, { sort: "newlyListed", anyCategory })] : [];
  const [fetched, misspelt] = await Promise.all([
    Promise.all([...primary, ...newest]),
    // One more search per listing type for common misspellings of the brand,
    // which fewer buyers find. A failure here shouldn't sink the scan.
    typos
      ? Promise.all(types.map((type) => fetchListings(typos, type, extra, { anyCategory }))).catch((err) => {
          console.error("Misspelling search failed", err);
          return [];
        })
      : [],
  ]);
  const byType = Object.fromEntries(types.map((type, index) => [type, fetched[index]]));
  const typoItems = misspelt
    .flatMap((result) => result.items)
    .map((item) => ({ ...item, misspelt: misspelling(item.title, query) }))
    .filter((item) => item.misspelt);

  // A listing offering both bidding and Buy It Now can come back twice
  const seen = new Set();
  const items = [...fetched.flatMap((result) => result.items), ...typoItems]
    .filter((item) => !seen.has(item.itemId) && seen.add(item.itemId))
    // Recompute time left so cached results stay accurate
    .map((item) => ({ ...item, hoursLeft: hoursUntil(item.endTime) }));

  const genuine = items.filter((item) => !isReplica(item.title));
  const shown = includeJunk ? genuine : genuine.filter((item) => !isJunk(item.title));
  const sum = (field) => fetched.reduce((total, result) => total + result[field], 0);

  return {
    items: pickup ? shown.map((item) => ({ ...item, pickup: true })) : charity ? shown.map((item) => ({ ...item, charity: true })) : shown,
    stats: {
      auctionsOnEbay: byType.AUCTION ? byType.AUCTION.total : null,
      buyItNowOnEbay: byType.BUY_IT_NOW
        ? byType.BUY_IT_NOW.total
        : shown.length
        ? null
        : await countBuyItNow(query),
      checked: sum("checked"),
      notWatches: sum("notWatches"),
      outsideUk: sum("outsideUk"),
      replicas: items.length - genuine.length,
      junk: genuine.length - shown.length,
      shown: shown.length,
      misspelt: shown.filter((item) => item.misspelt).length,
    },
  };
}

// Results per page, the most eBay returns at once
const PAGE_SIZE = 50;

// One page of UK listings of one type. offset steps through eBay's results
// past the first 50; sort overrides the type's usual order. With
// anyCategory, it searches all of eBay and keeps watches filed outside the
// Watches category, which fewer buyers see.
async function fetchListings(brand, type, extra = "", { offset = 0, sort: sortBy, anyCategory = false } = {}) {
  const { filter, sort } = LISTING_TYPES[type];
  const order = sortBy ?? sort;
  const key = `${type}|${brand}|${extra}|${offset}|${order}|${anyCategory ? "any" : "watch"}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.result;

  const params = {
    q: anyCategory ? `${brand} watch` : brand,
    filter: [`buyingOptions:{${filter}},itemLocationCountry:GB`, extra].filter(Boolean).join(","),
    sort: order,
    limit: String(PAGE_SIZE),
  };
  if (offset) params.offset = String(offset);
  const page = await browsePage(params, { anyCategory });

  const watches = anyCategory ? page.items.filter(isMisfiledWatch) : page.items.filter(isWatchListing);
  const inUk = watches.filter(isInUk);
  const result = {
    items: inUk.map((item) => (anyCategory ? { ...toListing(item), misfiled: categoryName(item) } : toListing(item))),
    total: page.total,
    checked: page.items.length,
    notWatches: page.items.length - watches.length,
    outsideUk: watches.length - inUk.length,
  };

  searchCache.set(key, { result, expiresAt: Date.now() + SEARCH_CACHE_MS });

  return result;
}

// Several pages of one search, stopping once eBay runs out of results
async function fetchPages(brand, type, extra, pages, options = {}) {
  const first = await fetchListings(brand, type, extra, options);
  const more = [];
  for (let index = 1; index < pages && index * PAGE_SIZE < first.total; index++) {
    more.push(fetchListings(brand, type, extra, { ...options, offset: index * PAGE_SIZE }));
  }
  const rest = await Promise.all(more);
  const all = [first, ...rest];
  const sum = (field) => all.reduce((total, result) => total + result[field], 0);
  return {
    items: all.flatMap((result) => result.items),
    total: first.total,
    checked: sum("checked"),
    notWatches: sum("notWatches"),
    outsideUk: sum("outsideUk"),
  };
}

const categoryName = (item) => item.categories?.[0]?.categoryName ?? "another category";

// A watch on its own, filed outside eBay's watch categories: the title says
// watch, no category does, and it isn't a strap, box or clock
export function isMisfiledWatch(item) {
  const names = (item.categories || []).map((category) => category.categoryName || "");
  if (names.some((name) => /watch/i.test(name))) return false;
  if (names.some((name) => /clock|car|vehicle|motor|book|poster|toy|jewellery box/i.test(name))) return false;
  return /\bwatch(es)?\b/i.test(item.title ?? "") && !/\b(strap|band|box|bracelet only|parts?|clock|stand|winder|case only)\b/i.test(item.title ?? "");
}

// UK job lots of watches, auctions and Buy It Now. Parts and repairs stay
// in: many lots say "spares" to cover a watch or two that don't run.
export async function searchJobLots() {
  const fetched = await Promise.all(
    JOB_LOT_QUERIES.flatMap((query) => ["AUCTION", "BUY_IT_NOW"].map((type) => fetchListings(query, type)))
  );
  const seen = new Set();
  return fetched
    .flatMap((result) => result.items)
    .filter((item) => !seen.has(item.itemId) && seen.add(item.itemId))
    .filter((item) => isJobLot(item.title) && !isReplica(item.title))
    .map((item) => ({ ...item, hoursLeft: hoursUntil(item.endTime), spares: isJunk(item.title) }));
}

// The newest UK watch listings from one seller, for following a seller
export async function sellerListings(username, { limit = 20 } = {}) {
  const page = await browsePage({
    filter: `sellers:{${username}},itemLocationCountry:GB`,
    sort: "newlyListed",
    limit: String(limit),
  });
  return page.items
    .filter(isWatchListing)
    .filter(isInUk)
    .map(toListing)
    .filter((item) => !isReplica(item.title));
}

// Searches eBay sellers in Germany, France and Ireland who post to the UK,
// for auctions, Buy It Now or both. Each listing's totalCost is what it
// would cost landed in the UK, with import VAT, and abroad holds the
// working. Returns { items, stats } like searchListings.
export async function searchEurope(brand, { includeJunk = false, types = ["AUCTION"] } = {}) {
  const query = brand.toLowerCase();
  const searches = EUROPE_COUNTRIES.flatMap(({ code }) => types.map((type) => ({ code, type })));
  const fetched = await Promise.all(searches.map(({ code, type }) => fetchAbroad(query, type, code)));

  const seen = new Set();
  const items = fetched
    .flat()
    .filter((item) => !seen.has(item.itemId) && seen.add(item.itemId))
    .map((item) => ({ ...item, hoursLeft: hoursUntil(item.endTime) }));
  const genuine = items.filter((item) => !isReplica(item.title));
  const shown = includeJunk ? genuine : genuine.filter((item) => !isJunk(item.title));

  return {
    items: shown,
    stats: {
      auctionsOnEbay: null,
      buyItNowOnEbay: null,
      checked: items.length,
      notWatches: 0,
      outsideUk: 0,
      replicas: items.length - genuine.length,
      junk: genuine.length - shown.length,
      shown: shown.length,
      misspelt: 0,
      europe: true,
    },
  };
}

async function fetchAbroad(brand, type, country) {
  const key = `${type}|${brand}|${country}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.result;

  const { filter, sort } = LISTING_TYPES[type];
  const page = await browsePage({
    q: brand,
    filter: `buyingOptions:{${filter}},itemLocationCountry:${country},deliveryCountry:GB`,
    sort,
    limit: "50",
  });

  const result = page.items
    .filter(isWatchListing)
    .filter((item) => (item.itemLocation?.country ?? country) === country)
    // eBay UK shows these in pounds; anything still in euros is left out
    // rather than converted at a guessed rate
    .filter((item) => (item.currentBidPrice ?? item.price)?.currency === "GBP")
    .map(costedListing);

  searchCache.set(key, { result, expiresAt: Date.now() + SEARCH_CACHE_MS });
  return result;
}

// How many UK Buy It Now listings match, from a one-result search
async function countBuyItNow(brand) {
  const key = `count|${brand}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.result;

  const result = await browsePage({
    q: brand,
    filter: "buyingOptions:{FIXED_PRICE},itemLocationCountry:GB",
    limit: "1",
  })
    .then((page) => page.total)
    // The count only explains an empty scan, so a failure shouldn't stop it
    .catch(() => null);

  searchCache.set(key, { result, expiresAt: Date.now() + SEARCH_CACHE_MS });

  return result;
}

// What to compare a listing against: its reference number where it has one,
// otherwise a known model name such as "Seiko Turtle". Returns
// { key, query, matches(title) }, or null when there is neither.
function comparisonModel(item, brand) {
  if (item.modelRef) {
    // SRPD55K1 and SRPD55J1 share one lookup
    const base = baseModel(item.modelRef);
    return {
      key: `ref:${base}`,
      query: `${brand} ${base}`.trim(),
      matches: (title) => sameModel(baseModel(extractModelRef(title) ?? ""), base),
    };
  }
  if (item.modelName) {
    return {
      key: `name:${item.modelName}`,
      query: item.modelName,
      // A listing with its own reference is a specific watch, so only
      // compare against others known by the same name alone
      matches: (title) => !extractModelRef(title) && extractModelName(title) === item.modelName,
    };
  }
  return null;
}

// Looks up current Buy It Now prices for each listing's model, in the same
// condition where possible. Returns { [itemId]: stats }, where stats is
// { median, low, high, count, ignored, condition, matchedBy } or null when
// too few listings match. condition is "NEW", "USED", or null when the
// estimate had to mix conditions; matchedBy is "reference" or "name".
// onLimit is called if any lookup hit eBay's call allowance; those listings
// are left without an estimate.
export async function getComparables(brand, items, { onLimit } = {}) {
  const lookups = new Map();
  const keyFor = new Map();
  for (const item of items) {
    const model = comparisonModel(item, brand);
    if (!model) continue;
    const details = caseDetails(item.title);
    const key = `${model.key}|${item.conditionGroup ?? ""}|${details.size ?? ""}|${details.precious ? "precious" : ""}|${details.ladies ? "ladies" : ""}|${details.movement ?? ""}`;
    keyFor.set(item.itemId, key);
    lookups.set(key, { model, condition: item.conditionGroup, details });
  }

  const lookUp = (list) =>
    mapPool(list, COMPS_CONCURRENCY, ([, { model, condition, details }]) =>
      comparablesFor(brand, model, condition, details).catch((err) => {
        if (err.limitReached) onLimit?.();
        return null;
      })
    );
  const entries = [...lookups.entries()];
  const stats = await lookUp(entries);
  const byKey = Object.fromEntries(entries.map(([key], index) => [key, stats[index]]));

  // A reference with too few listings ("Orient Ray II FAA02004B9") falls
  // back to the model name in the title, when there is a known one
  const retry = new Map();
  const retryFor = new Map();
  for (const item of items) {
    const key = keyFor.get(item.itemId);
    if (!key || byKey[key] || !item.modelRef) continue;
    const modelName = extractModelName(item.title);
    if (!modelName) continue;
    const model = comparisonModel({ ...item, modelRef: null, modelName }, brand);
    const details = caseDetails(item.title);
    const nameKey = `${model.key}|${item.conditionGroup ?? ""}|${details.size ?? ""}|${details.precious ? "precious" : ""}|${details.ladies ? "ladies" : ""}|${details.movement ?? ""}`;
    retryFor.set(item.itemId, nameKey);
    retry.set(nameKey, { model: { ...model, matches: (title) => extractModelName(title) === modelName }, condition: item.conditionGroup, details });
  }
  const retryEntries = [...retry.entries()];
  const retryStats = retryEntries.length ? await lookUp(retryEntries) : [];
  retryEntries.forEach(([key], index) => {
    byKey[key] = retryStats[index];
  });

  return Object.fromEntries([...keyFor].map(([itemId, key]) => [itemId, byKey[retryFor.get(itemId) ?? key] ?? byKey[key]]));
}

// Tries the closest match first, then looser ones when there are too few
// listings to judge: same case size and metal in the same condition, the
// model alone in the same condition, then both again in any condition. The
// any-condition search only runs when the same-condition one falls short,
// so this costs no more eBay calls than matching the model alone.
async function comparablesFor(brand, baseModel, condition, details) {
  // Ladies' and men's watches are never compared, even in the looser tries,
  // and nor are automatics and quartz watches when both titles say
  const model = {
    ...baseModel,
    matches: (title) =>
      baseModel.matches(title) && isLadies(title) === Boolean(details.ladies) && !movementsClash(details.movement, title),
  };
  const detailed = { ...model, matches: (title) => model.matches(title) && detailsMatch(details, title) };
  for (const cond of condition ? [condition, null] : [null]) {
    const listings = await fetchComparables(brand, model, cond);
    const close = summarise(listings, detailed, cond);
    if (close) {
      const matched = describeDetails(details);
      return matched ? { ...close, details: matched } : close;
    }
    const loose = summarise(listings, model, cond);
    if (loose) return loose;
  }
  return null;
}

// "40mm" or "solid gold, 38mm" for the card, or null when nothing beyond
// the model was matched
function describeDetails(details) {
  const parts = [details.precious && "solid gold or platinum", details.size && `${details.size}mm`].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

// The current Buy It Now listings for a model, as { title, price }, fetched
// once per model and condition and cached
async function fetchComparables(brand, model, condition) {
  const key = `${brand.toLowerCase()}|${model.key}|${condition ?? "ANY"}`;
  const cached = compsCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.listings;

  if (!compsInFlight.has(key)) {
    compsInFlight.set(
      key,
      lookUpComparables(key, model, condition).finally(() => compsInFlight.delete(key))
    );
  }
  return compsInFlight.get(key);
}

async function lookUpComparables(key, model, condition) {
  // Another server instance, an alert check or the daily run may already
  // have looked this model up
  const saved = await readComps(key);
  if (saved) {
    compsCache.set(key, { listings: saved.listings, expiresAt: saved.fetchedAt + COMPS_CACHE_MS });
    return saved.listings;
  }

  const filters = [
    "buyingOptions:{FIXED_PRICE}",
    "priceCurrency:GBP",
    "itemLocationCountry:GB",
  ];
  if (condition) filters.push(`conditions:{${condition}}`);

  const summaries = await browseSearch({
    q: model.query,
    filter: filters.join(","),
    limit: "50",
  });

  const listings = summaries
    .filter(isInUk)
    .filter(isWatchListing)
    .filter((item) => !isJunk(item.title) && !isReplica(item.title))
    .map((item) => ({ title: item.title, price: parseFloat(item.price?.value) }))
    .filter((item) => item.price > 0);

  compsCache.set(key, { listings, expiresAt: Date.now() + COMPS_CACHE_MS });
  await saveComps(key, listings);

  return listings;
}

// Price stats from the listings that really are the same model, or null
// when too few match
function summarise(listings, model, condition) {
  const prices = listings
    .filter((item) => model.matches(item.title))
    .map((item) => item.price)
    .sort((a, b) => a - b);

  const kept = withoutOutliers(prices);
  if (kept.length < MIN_COMPS) return null;

  return {
    median: median(kept),
    low: kept[0],
    high: kept[kept.length - 1],
    count: kept.length,
    ignored: prices.length - kept.length,
    condition,
    matchedBy: model.key.startsWith("ref:") ? "reference" : "name",
  };
}

// Fetches the latest state of saved auctions. Returns { items, missing },
// where missing lists IDs eBay no longer returns (usually ended listings).
export async function getAuctions(itemIds) {
  const items = [];
  const missing = [];

  const fetched = await mapPool(itemIds, ITEM_CONCURRENCY, fetchItem);

  itemIds.forEach((itemId, index) => {
    if (fetched[index]) {
      const item = costedListing(fetched[index]);
      items.push({ ...item, hoursLeft: hoursUntil(item.endTime) });
    } else {
      missing.push(itemId);
    }
  });

  return { items, missing };
}

async function fetchItem(itemId) {
  const token = await getAccessToken();

  const res = await fetch(ITEM_URL + encodeURIComponent(itemId), {
    headers: { Authorization: `Bearer ${token}`, ...BROWSE_HEADERS },
    cache: "no-store",
  });

  if (res.status === 404) return null;

  if (!res.ok) {
    throw await ebayFailure(res, "item lookup");
  }

  return res.json();
}

// One listing by the item number in its eBay address, or null when eBay no
// longer returns it (an ended listing, usually) or it has several variations
export async function getItemByNumber(number) {
  const token = await getAccessToken();
  const res = await fetch(`${ITEM_URL}get_item_by_legacy_id?legacy_item_id=${encodeURIComponent(number)}`, {
    headers: { Authorization: `Bearer ${token}`, ...BROWSE_HEADERS },
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw await ebayFailure(res, "item lookup");
  return costedListing(await res.json());
}

// UK listings that look like a photo, through eBay's image search (marked
// experimental by eBay). Returns up to limit listings as { itemId, title,
// totalCost, image, url, condition }, leaving out excludeId. Similar-looking
// isn't the same model, so these are for judging by eye, not for estimates.
export async function similarByPhoto(imageUrl, { excludeId, limit = 8 } = {}) {
  let url;
  try {
    url = new URL(imageUrl);
  } catch {
    throw new EbayError("That isn't a photo address", 400);
  }
  if (url.protocol !== "https:" || url.hostname !== IMAGE_HOST) throw new EbayError("Only eBay photos can be searched", 400);
  // A mid-sized copy is plenty for matching
  url.pathname = url.pathname.replace(/s-l\d+\./, "s-l500.");

  const photo = await fetch(url.toString(), { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!photo.ok) throw new EbayError(`Couldn't fetch the photo (${photo.status})`, 502);
  return searchByImage(Buffer.from(await photo.arrayBuffer()), { excludeId, limit });
}

// UK listings that look like a photo you took yourself, for the photo
// price wizard. Same results as similarByPhoto.
export async function similarToUpload(bytes, { limit = 12 } = {}) {
  if (!bytes?.length) throw new EbayError("That photo is empty", 400);
  return searchByImage(bytes, { limit });
}

async function searchByImage(bytes, { excludeId, limit }) {
  if (bytes.length > MAX_IMAGE_BYTES) throw new EbayError("That photo is too large to search", 400);

  const token = await getAccessToken();
  const categoryId = await getWatchCategoryId();
  const search = new URL(IMAGE_SEARCH_URL);
  search.searchParams.set("limit", String(limit + 4));
  search.searchParams.set("filter", "itemLocationCountry:GB");
  if (categoryId) search.searchParams.set("category_ids", categoryId);

  const res = await fetch(search.toString(), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...BROWSE_HEADERS },
    body: JSON.stringify({ image: bytes.toString("base64") }),
    cache: "no-store",
  });
  if (!res.ok) throw await ebayFailure(res, "photo search");
  const { itemSummaries = [] } = await res.json();

  return itemSummaries
    .filter((item) => item.itemId !== excludeId && isWatchListing(item) && !isJunk(item.title) && !isReplica(item.title))
    .slice(0, limit)
    .map((item) => {
      const listing = toListing(item);
      return {
        itemId: listing.itemId,
        title: listing.title,
        totalCost: listing.totalCost,
        listingType: listing.listingType,
        image: listing.image,
        url: listing.url,
        condition: listing.condition,
      };
    });
}

// The search already filters to UK listings; this catches any that slip
// through. Listings without a stated location are kept.
function isInUk(item) {
  const country = item.itemLocation?.country;
  return !country || country === "GB";
}

// Reads this app's Browse API allowance from eBay's Developer Analytics
// API. Returns { limit, remaining, used, reset } for the tightest Browse
// limit, or null when eBay doesn't report one.
export async function getUsage() {
  if (cachedUsage && cachedUsage.expiresAt > Date.now()) return cachedUsage.usage;

  const token = await getAccessToken();
  const url = new URL(RATE_LIMIT_URL);
  url.searchParams.set("api_context", "buy");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new EbayError(
      `eBay usage lookup failed (${res.status}): ${await res.text()}`,
      502
    );
  }

  const data = await res.json();
  const rates = (data.rateLimits || [])
    .filter((api) => /browse/i.test(api.apiName || ""))
    .flatMap((api) => api.resources || [])
    .flatMap((resource) => resource.rates || [])
    .filter((rate) => Number.isFinite(rate.limit) && Number.isFinite(rate.remaining));

  // The rate with the least room left is the one that stops scans first
  const tightest = rates.sort(
    (a, b) => a.remaining / a.limit - b.remaining / b.limit
  )[0];

  const usage = tightest
    ? {
        limit: tightest.limit,
        remaining: tightest.remaining,
        used: tightest.limit - tightest.remaining,
        reset: tightest.reset ?? null,
      }
    : null;

  cachedUsage = { usage, expiresAt: Date.now() + USAGE_CACHE_MS };
  return usage;
}

export function isReplica(title) {
  return REPLICA_PATTERNS.some((pattern) => pattern.test(title));
}

export function isJunk(title) {
  return JUNK_PATTERNS.some((pattern) => pattern.test(title)) || isAccessory(title);
}

// "Badalassi Calfskin Strap - Tan": a strap on its own, ending the title,
// with nothing that says a watch comes with it
const LOOSE_STRAP =
  /\b(leather|calfskin|calf|rubber|silicone|nato|canvas|suede|fkm|tropic|perlon|mesh|milanese|cordura|sailcloth|velcro)\s+(watch\s+)?(strap|band)s?\b(\s*[-–,]?\s*[a-z]+)?\s*$/i;
const WATCH_WORDS =
  /\b(watch|watches|wristwatch|automatic|auto|quartz|chronograph|chrono|divers?|mechanical|hand ?wind|kinetic|solar|eco-?drive|g-?shock|dial|on|with|w\/|case)\b/i;
// "Dial and hands", which are sold as parts
const DIAL_AND_HANDS = /\b(dial|bezel|crown)\s+(and|&|\+)\s+hands\b|\bhands\s+(and|&|\+)\s+dial\b/i;

// A bracelet, links or clasp sold on their own: "bracelet for SKX007",
// "end links", "deployant clasp", or a bracelet with a lug width (16-24mm)
const BRACELET_PART =
  /\b(bracelet|strap|band)\s+(for|to fit|fits)\b|\bfits?\s+[a-z]+|\b(replacement|spare|aftermarket|oem)\s+(bracelet|links?|clasp|end ?links?)\b|\bend ?links?\b|\bendlinks\b|\bbracelet\s+links?\b|\blinks?\s+x\s?\d|\bx\s?\d\s+links?\b|\b(deployant|deployment|folding)\s+clasp\b|\bclasp\s+\d{2}\s?mm\b/i;
const BRACELET_LUG_WIDTH = /\bbracelet\b.*\b(1[6-9]|2[0-4])\s?mm\b|\b(1[6-9]|2[0-4])\s?mm\b.*\bbracelet\b/i;
// Words that say a whole watch comes with it
const WITH_A_WATCH =
  /\b(watch|watches|wristwatch|automatic|auto|quartz|chronograph|chrono|divers?|mechanical|hand ?wind|kinetic|solar|eco-?drive|g-?shock|dial|on|with|w\/|case|plus|inc|including|box|papers|full set|working|serviced)\b/i;

function isAccessory(title) {
  if (DIAL_AND_HANDS.test(title)) return true;
  if (LOOSE_STRAP.test(title) && !WATCH_WORDS.test(title.replace(/\bwatch\s+(strap|band)/gi, "$1"))) return true;
  const bare = title.replace(/\bwatch\s+(bracelet|strap|band)/gi, "$1");
  return (BRACELET_PART.test(title) || BRACELET_LUG_WIDTH.test(title)) && !WITH_A_WATCH.test(bare);
}

// A listing with its cost to you: as it stands for a UK seller, or landed
// in the UK, with import VAT, for a seller in Europe
function costedListing(item) {
  const listing = toListing(item);
  const country = item.itemLocation?.country;
  return EUROPE_COUNTRIES.some(({ code }) => code === country) ? withImportCosts(listing, country) : listing;
}

function toListing(item) {
  const options = item.buyingOptions || [];
  // Listings that offer both count as auctions, since the bid decides
  const isAuction = options.includes("AUCTION") || item.currentBidPrice !== undefined;
  const currentBid = parseFloat(
    (isAuction ? item.currentBidPrice?.value : undefined) ?? item.price?.value ?? 0
  );
  const modelRef = extractModelRef(item.title);
  const postage = getPostage(item.shippingOptions);

  return {
    itemId: item.itemId,
    title: item.title,
    url: item.itemWebUrl,
    image: item.image?.imageUrl,
    // The main photo first, then any others, for the gallery
    images: [item.image, ...(item.additionalImages || [])]
      .map((image) => image?.imageUrl)
      .filter(Boolean)
      .slice(0, MAX_IMAGES),
    listingType: isAuction ? "AUCTION" : "BUY_IT_NOW",
    bestOffer: options.includes("BEST_OFFER"),
    condition: item.condition,
    conditionId: item.conditionId ?? null,
    conditionGroup: conditionGroup(item.conditionId),
    modelRef,
    modelName: modelRef ? null : extractModelName(item.title),
    currentBid,
    postage,
    // Postage unknown (collection only or calculated) counts as zero
    totalCost: Math.round((currentBid + (postage ?? 0)) * 100) / 100,
    bidCount: item.bidCount || 0,
    // Buy It Now listings can run until sold, so may have no end time
    endTime: isAuction ? item.itemEndDate : null,
    seller: toSeller(item.seller),
    // eBay checks these with its own experts before they reach the buyer
    authenticityGuarantee: (item.qualifiedPrograms || []).includes("AUTHENTICITY_GUARANTEE"),
  };
}

function toSeller(seller) {
  if (!seller) return null;

  const percentage = parseFloat(seller.feedbackPercentage);

  return {
    username: seller.username ?? null,
    feedbackScore: Number.isFinite(seller.feedbackScore) ? seller.feedbackScore : null,
    feedbackPercentage: Number.isFinite(percentage) ? percentage : null,
    // BUSINESS or INDIVIDUAL. Buying from a UK private seller adds eBay's
    // Buyer Protection fee.
    accountType: seller.sellerAccountType ?? null,
  };
}

// eBay condition IDs 1000 to 1999 are new; 2000 and above are refurbished
// or used. Returns "NEW", "USED", or null when eBay doesn't say.
function conditionGroup(conditionId) {
  const id = parseInt(conditionId, 10);
  if (!Number.isFinite(id)) return null;
  return id < 2000 ? "NEW" : "USED";
}

// Runs fn over items with at most limit calls in flight at once, starting
// the next as soon as one finishes. Results keep the order of items.
export async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function hoursUntil(endTime) {
  if (!endTime) return 0;
  return Math.max(new Date(endTime).getTime() - Date.now(), 0) / 3_600_000;
}

function getPostage(shippingOptions) {
  if (!shippingOptions?.length) return null;

  const costs = shippingOptions
    .map((option) => option.shippingCost?.value)
    .filter((value) => value !== undefined)
    .map(parseFloat);

  if (!costs.length) return null;

  return Math.min(...costs);
}

// Drops prices far from the median of a sorted list
export function withoutOutliers(sorted) {
  if (sorted.length < MIN_COMPS) return sorted;
  const middle = median(sorted);
  return sorted.filter(
    (price) => price <= middle * OUTLIER_FACTOR && price >= middle / OUTLIER_FACTOR
  );
}

function median(sorted) {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export class EbayError extends Error {
  constructor(message, status, { limitReached = false } = {}) {
    super(message);
    this.status = status;
    // True when eBay refused the call because the daily allowance is used up
    this.limitReached = limitReached;
  }
}

// Turns a failed eBay response into an EbayError. eBay answers 429 once the
// app has used its call allowance, which gets a plain-English message.
async function ebayFailure(res, what) {
  if (res.status === 429) {
    return new EbayError(
      "You've used this app's eBay call allowance for now. Scans will work again once it resets.",
      429,
      { limitReached: true }
    );
  }
  return new EbayError(`eBay ${what} failed (${res.status}): ${await res.text()}`, 502);
}
