// eBay UK's Buyer Protection fee, which you pay as the buyer when the
// seller is a UK private seller. Business sellers and sellers abroad charge
// none. From eBay UK's help page: 10p a listing, plus 7% of the price up to
// £20, 4% from £20 to £300 and 2% from £300 to £4,000. Nothing above that.
export const BUYER_FEE_FLAT = 0.1;
const BANDS = [
  { upTo: 20, rate: 0.07 },
  { upTo: 300, rate: 0.04 },
  { upTo: 4000, rate: 0.02 },
];

export function buyerProtectionFee(price) {
  const value = Number(price);
  if (!(value > 0)) return 0;
  let fee = BUYER_FEE_FLAT;
  let from = 0;
  for (const { upTo, rate } of BANDS) {
    if (value <= from) break;
    fee += (Math.min(value, upTo) - from) * rate;
    from = upTo;
  }
  return Math.round(fee * 100) / 100;
}

// The fee you'd pay on this listing: only for a UK private seller, as eBay
// reports the seller's account type. Postage isn't charged on.
export function buyerFeeFor(item) {
  if (item?.abroad) return 0;
  if (item?.seller?.accountType !== "INDIVIDUAL") return 0;
  return buyerProtectionFee(item.currentBid);
}

// The highest price whose price, postage and fee together stay within limit
export function maxPriceWithFee(limit, postage = 0) {
  const budget = limit - postage;
  if (!(budget > 0)) return 0;
  let price = Math.floor(budget);
  while (price > 0 && price + buyerProtectionFee(price) > budget) price -= 1;
  return price;
}

// Settings saved before the fee fix carry eBay's old 13% selling fee.
// Private sellers in the UK have paid no selling fee since October 2024, so
// that default is moved to 0% once. A figure you typed yourself is kept.
export const FEE_VERSION = 2;
export function withCurrentFees(stored, defaults) {
  const merged = { ...defaults, ...(stored ?? {}) };
  if (stored && stored.feeVersion !== FEE_VERSION) {
    if (stored.sellingFeePercent === 13) merged.sellingFeePercent = defaults.sellingFeePercent;
    merged.feeVersion = FEE_VERSION;
  }
  return merged;
}
