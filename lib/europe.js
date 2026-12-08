// Buying from eBay sellers in Europe: which countries are searched, and
// what a watch costs once it reaches the UK. A guide, not customs advice.
//
// Up to £135, eBay charges UK VAT at checkout and there's no duty. Over
// £135 the courier collects import VAT, any duty and a handling fee before
// delivering. Duty depends on where the watch was made: none for EU-made
// watches under the UK-EU trade deal, a charge for Swiss, Japanese and others,
// so the app warns rather than guessing a rate.

export const EUROPE_COUNTRIES = [
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "IE", name: "Ireland" },
];

export const IMPORT_VAT = 0.2;
// Goods worth more than this pay VAT, duty and a fee on arrival
export const LOW_VALUE_LIMIT = 135;
// A typical courier handling fee for collecting VAT on arrival
export const HANDLING_FEE = 12;

export function countryName(code) {
  return EUROPE_COUNTRIES.find((country) => country.code === code)?.name ?? code;
}

const round = (value) => Math.round(value * 100) / 100;

// What a watch costs delivered to the UK, from its price and postage in
// pounds. VAT is added on top: eBay's prices for European listings don't
// always include it, and counting it keeps a deal from looking better than
// it is. Returns { goods, vat, handling, total, dutyMayApply }.
export function landedCost(price, postage) {
  const goods = round(Number(price || 0) + Number(postage || 0));
  const overLimit = Number(price || 0) > LOW_VALUE_LIMIT;
  const vat = round(goods * IMPORT_VAT);
  const handling = overLimit ? HANDLING_FEE : 0;
  return { goods, vat, handling, total: round(goods + vat + handling), dutyMayApply: overLimit };
}

// Turns a listing priced abroad into one costed for the UK: totalCost
// becomes the landed cost, and abroad keeps the working
export function withImportCosts(item, country) {
  const landed = landedCost(item.currentBid, item.postage);
  return {
    ...item,
    totalCost: landed.total,
    abroad: { country, name: countryName(country), ...landed },
  };
}

// The most to bid or pay for a European listing so that its landed cost
// stays within limit (in pounds, delivered). Allows for the handling fee
// once the price would pass the low-value limit.
export function maxPriceAbroad(limit, postage) {
  const post = Number(postage || 0);
  const under = limit / (1 + IMPORT_VAT) - post;
  if (under <= LOW_VALUE_LIMIT) return Math.max(Math.floor(under), 0);
  const over = (limit - HANDLING_FEE) / (1 + IMPORT_VAT) - post;
  return Math.max(Math.floor(Math.max(over, LOW_VALUE_LIMIT)), 0);
}
