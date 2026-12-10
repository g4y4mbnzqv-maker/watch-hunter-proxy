// Watches you bought and sold, and what they say about the app's estimates.
// A deal is { id, itemId, title, brand, url, image, boughtOn, boughtFor, askingMedian,
// estimate, soldOn, soldFor, fees, postageOut, platform, extraCosts }. boughtFor
// includes postage. fees of null means the usual fees for the platform.
// extraCosts is a list of { id, what, amount }: a service, battery, strap and
// so on, paid after buying.

export const PLATFORMS = [
  { key: "ebay", label: "eBay" },
  { key: "vinted", label: "Vinted" },
  { key: "other", label: "Elsewhere" },
];

// Where a watch was bought, for the report on which sources pay best
export const SOURCES = [
  { key: "ebay-auction", label: "eBay auction" },
  { key: "ebay-bin", label: "eBay Buy It Now" },
  { key: "ebay-europe", label: "eBay Europe" },
  { key: "vinted", label: "Vinted" },
  { key: "facebook", label: "Facebook Marketplace" },
  { key: "gumtree", label: "Gumtree" },
  { key: "car-boot", label: "Car boot or market" },
  { key: "shop", label: "Charity or second-hand shop" },
  { key: "private", label: "Friend or family" },
  { key: "other", label: "Elsewhere" },
];

export function sourceLabel(key) {
  return SOURCES.find((source) => source.key === key)?.label ?? "Not set";
}

// The source a listing logged from the app came from
export function sourceOf(item) {
  if (item.abroad) return "ebay-europe";
  if (item.listingType === "AUCTION") return "ebay-auction";
  if (item.listingType === "BUY_IT_NOW" && item.url) return "ebay-bin";
  return "";
}

// Profit by where you bought, best first. For each source: watches bought,
// sold and in stock, profit on sales, average profit a sale, margin (profit
// as a share of what the sold watches cost) and, where you logged the time
// spent, profit an hour. Watches without a source are grouped as "".
export function sourceReport(deals, settings) {
  const groups = {};
  for (const deal of deals) (groups[deal.source || ""] ??= []).push(deal);
  return Object.entries(groups)
    .map(([source, list]) => {
      const sold = list.filter(isSold);
      const profit = round(sold.reduce((total, deal) => total + dealProfit(deal, settings), 0));
      const cost = sold.reduce((total, deal) => total + dealCost(deal), 0);
      const timed = sold.filter((deal) => Number(deal.hours) > 0);
      const hours = timed.reduce((total, deal) => total + Number(deal.hours), 0);
      return {
        source,
        label: sourceLabel(source),
        bought: list.length,
        sold: sold.length,
        inStock: list.length - sold.length,
        profit,
        average: sold.length ? Math.round(profit / sold.length) : null,
        margin: cost > 0 ? Math.round((profit / cost) * 100) : null,
        perHour: hours > 0 ? Math.round(timed.reduce((total, deal) => total + dealProfit(deal, settings), 0) / hours) : null,
      };
    })
    .sort((a, b) => b.profit - a.profit || b.bought - a.bought);
}

// Sales needed before the app suggests a new expected sale price
export const MIN_SALES_FOR_RATIO = 3;

const DAY_MS = 86_400_000;

export function isSold(deal) {
  return deal.soldFor !== null && deal.soldFor !== undefined && deal.soldFor !== "";
}

// Kinds of cost to pick from, though any wording is fine
export const COST_KINDS = ["Service", "Battery", "Strap or bracelet", "Crystal", "Polishing", "Parts", "Postage to a watchmaker", "Box"];

// What you spent on a watch after buying it
export function extraCosts(deal) {
  const list = Array.isArray(deal.extraCosts) ? deal.extraCosts : [];
  return round(list.reduce((total, cost) => total + (Number(cost?.amount) || 0), 0));
}

// Everything a watch has cost you: the price with postage, plus extras
export function dealCost(deal) {
  return round(Number(deal.boughtFor || 0) + extraCosts(deal));
}

// Fees on a sale: what was entered, else the eBay fee from Settings. Vinted
// charges UK sellers nothing, and other places vary, so those default to 0.
export function dealFees(deal, settings) {
  if (!isSold(deal)) return 0;
  if (deal.fees !== null && deal.fees !== undefined && deal.fees !== "") return Number(deal.fees);
  return deal.platform === "ebay" ? round(Number(deal.soldFor) * (settings.sellingFeePercent / 100)) : 0;
}

// Profit on a sold watch, or null while it is unsold
export function dealProfit(deal, settings) {
  if (!isSold(deal)) return null;
  return round(Number(deal.soldFor) - dealFees(deal, settings) - Number(deal.postageOut || 0) - dealCost(deal));
}

export function daysToSell(deal) {
  if (!isSold(deal) || !deal.boughtOn || !deal.soldOn) return null;
  return Math.max(Math.round((Date.parse(deal.soldOn) - Date.parse(deal.boughtOn)) / DAY_MS), 0);
}

export function summarise(deals, settings) {
  const sold = deals.filter(isSold);
  const unsold = deals.filter((deal) => !isSold(deal));
  const days = sold.map(daysToSell).filter((value) => value !== null);
  const sum = (list, value) => round(list.reduce((total, deal) => total + value(deal), 0));
  return {
    bought: deals.length,
    sold: sold.length,
    profit: sum(sold, (deal) => dealProfit(deal, settings)),
    revenue: sum(sold, (deal) => Number(deal.soldFor)),
    inStock: unsold.length,
    stockCost: sum(unsold, dealCost),
    medianDays: median(days),
  };
}

// What your watches sold for as a share of the median Buy It Now asking
// price when you bought them: the real figure behind "Expected sale price".
// Overall, and by brand where a brand has enough sales.
export function saleRatio(deals) {
  const usable = deals.filter((deal) => isSold(deal) && Number(deal.askingMedian) > 0);
  const percent = (list) => Math.round(median(list.map((deal) => (Number(deal.soldFor) / Number(deal.askingMedian)) * 100)));

  const brands = {};
  for (const deal of usable) (brands[deal.brand || "Other"] ??= []).push(deal);
  const byBrand = Object.entries(brands)
    .filter(([, list]) => list.length >= MIN_SALES_FOR_RATIO)
    .map(([brand, list]) => ({ brand, percent: percent(list), count: list.length }))
    .sort((a, b) => b.count - a.count);

  return {
    count: usable.length,
    percent: usable.length >= MIN_SALES_FOR_RATIO ? percent(usable) : null,
    byBrand,
  };
}

const CSV_COLUMNS = [
  ["Watch", (deal) => deal.title],
  ["Brand", (deal) => deal.brand],
  ["Bought from", (deal) => (deal.source ? sourceLabel(deal.source) : "")],
  ["Hours spent", (deal) => deal.hours ?? ""],
  ["Bought on", (deal) => deal.boughtOn],
  ["Bought for (incl. postage)", (deal) => deal.boughtFor],
  ["Extra costs", (deal) => extraCosts(deal) || ""],
  [
    "Extra costs, itemised",
    (deal) =>
      (Array.isArray(deal.extraCosts) ? deal.extraCosts : [])
        .filter((cost) => Number(cost?.amount) > 0)
        .map((cost) => `${cost.what || "Other"} £${Number(cost.amount)}`)
        .join("; "),
  ],
  ["Asking median when bought", (deal) => deal.askingMedian],
  ["Estimated resale", (deal) => deal.estimate],
  ["Sold on", (deal) => deal.soldOn],
  ["Sold for", (deal) => deal.soldFor],
  ["Sold on platform", (deal, settings) => (isSold(deal) ? PLATFORMS.find((p) => p.key === deal.platform)?.label : "")],
  ["Fees", (deal, settings) => (isSold(deal) ? dealFees(deal, settings) : "")],
  ["Postage out", (deal) => deal.postageOut],
  ["Profit", (deal, settings) => dealProfit(deal, settings)],
  ["eBay listing", (deal) => deal.url],
];

// A spreadsheet-ready copy, for backups and tax records
export function toCsv(deals, settings) {
  const cell = (value) => {
    let text = value === null || value === undefined ? "" : String(value);
    // A seller's title starting with = + - or @ would run as a formula in
    // Excel; a leading apostrophe keeps it as text. Numbers are left alone.
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [
    CSV_COLUMNS.map(([name]) => cell(name)).join(","),
    ...deals.map((deal) => CSV_COLUMNS.map(([, value]) => cell(value(deal, settings))).join(",")),
  ].join("\n");
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function round(value) {
  return Math.round(value * 100) / 100;
}

// Your past sales of the same model as a title, newest first: by model
// reference, or by well-known name when there's no reference
export function pastSales(deals, title, keyOf) {
  const key = keyOf(title);
  if (!key) return [];
  return deals
    .filter((deal) => isSold(deal) && keyOf(deal.title) === key)
    .sort((a, b) => String(b.soldOn).localeCompare(String(a.soldOn)));
}
