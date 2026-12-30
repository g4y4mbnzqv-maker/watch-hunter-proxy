import { buyerFeeFor, maxPriceWithFee } from "./fees";
import { SERVICE_DEFAULTS, serviceCostsFor } from "./serviceCosts";
import { maxPriceAbroad } from "./europe";
import { isSpecialEdition } from "./wording";
import { isTooCheap } from "./fakes";
import { brandFromTitle } from "./brands";

// Auction results needed before they replace asking prices; matches
// MIN_SOLD in lib/priceIndex.js
const MIN_SOLD_RESULTS = 4;

// An estimate from fewer Buy It Now listings than this is rough
const ROUGH_BELOW_COUNT = 4;
// ...as is one where the dearest listing costs this many times the cheapest
const ROUGH_SPREAD = 2.5;

export const DEFAULT_SETTINGS = {
  // Share of the median Buy It Now asking price you expect to sell for
  resalePercent: 85,
  // eBay's fee on your resale, as a percentage. UK private sellers pay none;
  // business sellers pay about 13%
  sellingFeePercent: 0,
  // Which fee rules the saved settings follow (see lib/fees.js)
  feeVersion: 2,
  // What it costs you to post the watch to your buyer
  postageOut: 5,
  // Vinted's fee on your sale, as a percentage. UK sellers pay none, and
  // the buyer pays postage.
  vintedFeePercent: 0,
  // Battery, service, cleaning or anything else per watch
  extraCosts: 0,
  // Profit a listing must clear to count as a deal
  minProfit: 30,
  // Hide auctions already costing more than this; 0 means no limit
  maxBudget: 0,
  // Profit you're aiming for each calendar month; 0 means none set
  monthlyGoal: 0,
  // Sellers below either of these are flagged for caution
  sellerMinFeedback: 50,
  sellerMinPositive: 98,
  // For hunts of watches you can collect
  postcode: "",
  // What work costs when a listing says it needs it
  ...SERVICE_DEFAULTS,
  // Expected sale price by brand, from your own sales: { Seiko: 80 }.
  // Brands not listed use resalePercent.
  brandResalePercent: {},
};

// The expected sale price to use for a listing: your own figure for its
// brand where you have one. Returns { percent, brand } where brand is set
// only when a brand figure applied.
export function resalePercentFor(item, settings) {
  const brand = item.brand || brandFromTitle(item.title);
  const own = brand && settings.brandResalePercent?.[brand];
  return own > 0 ? { percent: own, brand } : { percent: settings.resalePercent, brand: null };
}

// Works out resale, profit and the most you can bid for one auction.
// override is a resale value the user typed in, as { value, source } where
// source is "listing" or "model", or undefined to use the comparables.
export function analyse(item, settings, override) {
  const share = resalePercentFor(item, settings);
  // Recent auction results are what watches really sold for, so they're
  // used as they are; asking prices are cut to your expected sale price
  const sold = item.sold?.count >= MIN_SOLD_RESULTS ? item.sold : null;
  const resale =
    override?.value ??
    (sold ? round(sold.median) : item.comps ? round(item.comps.median * (share.percent / 100)) : null);

  const postageIn = item.postage ?? 0;
  // From abroad, the cost is what it takes to land in the UK, VAT included
  // eBay's Buyer Protection fee, when the seller is a UK private seller
  const buyerFee = buyerFeeFor(item);
  const buyCost = (item.abroad ? item.totalCost : item.currentBid + postageIn) + buyerFee;

  if (resale === null) {
    return { ...item, resale: null, resaleSource: null, profit: null, roi: null, maxBid: null, status: "unknown" };
  }

  // Your own values are trusted; estimates get checked for warning signs
  const roughReasons = override ? [] : roughEstimateReasons(sold ? { ...item, comps: null } : item);
  // A price far below every genuine listing needs checking whatever the value
  const tooCheap = isTooCheap(item);

  const sellingFees = resale * (settings.sellingFeePercent / 100);
  // Battery, service or crystal the listing says it needs
  const work = serviceCostsFor(item, settings);
  const netResale = resale - sellingFees - settings.postageOut - settings.extraCosts - work.total;
  const profit = round(netResale - buyCost);
  // Sold on Vinted instead: its own fee (none for UK sellers) and the
  // buyer pays postage
  const vintedProfit = round(
    resale - resale * ((settings.vintedFeePercent ?? 0) / 100) - settings.extraCosts - work.total - buyCost
  );
  // With a Buyer Protection fee, the bid that keeps price, postage and fee
  // within each limit
  const withinLimit = (limit) =>
    buyerFee > 0 ? maxPriceWithFee(limit, postageIn) : Math.max(Math.floor(limit - postageIn), 0);
  const profitLimit = withinLimit(netResale - settings.minProfit);
  // Never suggest bidding past Maximum spend, which includes postage
  const budgetLimit = settings.maxBudget > 0 ? withinLimit(settings.maxBudget) : Infinity;
  // From abroad, both limits are landed costs, so turn them back into a price
  const maxBid = item.abroad
    ? Math.min(
        maxPriceAbroad(Math.floor(netResale - settings.minProfit), postageIn),
        settings.maxBudget > 0 ? maxPriceAbroad(settings.maxBudget, postageIn) : Infinity
      )
    : Math.min(profitLimit, budgetLimit);

  return {
    ...item,
    resale,
    resaleSource: override ? override.source : sold ? "sold" : "comps",
    // Set when your own sales figure for the brand set the resale value
    brandPercent: !override && !sold && share.brand ? share : null,
    sellingFees: round(sellingFees),
    buyerFee,
    serviceCosts: work.items.length ? work : null,
    profit,
    vintedProfit,
    roi: buyCost > 0 ? Math.round((profit / buyCost) * 100) : null,
    maxBid,
    budgetCapped: budgetLimit < profitLimit,
    tooCheap,
    roughReasons,
    // A big profit on a shaky estimate needs checking before it counts
    status:
      profit >= settings.minProfit
        ? roughReasons.length || tooCheap
          ? "check"
          : "deal"
        : profit > 0
        ? "thin"
        : "loss",
  };
}

// Why an estimate from Buy It Now listings might be far out, if at all
export function roughEstimateReasons(item) {
  const reasons = [];
  const comps = item.comps;

  if (comps?.count < ROUGH_BELOW_COUNT) {
    reasons.push(`only ${comps.count} listings to go on`);
  }
  if (comps?.low > 0 && comps.high / comps.low > ROUGH_SPREAD) {
    reasons.push("asking prices vary a lot");
  }
  if (isSpecialEdition(item.title)) {
    reasons.push("special or limited edition");
  }
  // Prices are compared with current listings, mostly of newer watches
  if (/\bvintage\b/i.test(item.title ?? "")) {
    reasons.push("vintage, so newer listings may not compare");
  }

  return reasons;
}

function round(value) {
  return Math.round(value * 100) / 100;
}
