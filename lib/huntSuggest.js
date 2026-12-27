import { brandFromTitle } from "./brands";
import { baseModel, extractModelRef } from "./models";
import { extractModelName } from "./nicknames";
import { dealProfit, isSold } from "./dealLog";
import { cleanHunt } from "./hunts";

// Suggestions shown at most
export const MAX_SUGGESTIONS = 4;
// Auction results a price index model needs before it is suggested
const MIN_CLOSES = 4;

// "Seiko SKX007" for a title, or the brand alone, or null
export function huntQueryFor(title) {
  const brand = brandFromTitle(title);
  const ref = extractModelRef(title);
  const model = ref ? baseModel(ref) : extractModelName(title);
  if (brand && model && !model.toLowerCase().startsWith(brand.toLowerCase())) return `${brand} ${model}`;
  return model || brand || null;
}

const covered = (hunts, query) =>
  hunts.some((hunt) => {
    const words = hunt.query.toLowerCase();
    return words === query.toLowerCase() || query.toLowerCase().includes(words) && words.split(" ").length > 1;
  });

// Hunts worth adding, from what has made you money and what sells well in
// the price index. Each is { hunt, reason }.
export function suggestHunts({ deals = [], models = [], hunts = [], settings }) {
  const suggestions = [];
  const taken = new Set();
  const add = (query, hunt, reason) => {
    const key = query.toLowerCase();
    if (taken.has(key) || covered(hunts, query)) return;
    taken.add(key);
    const clean = cleanHunt({ ...hunt, id: `suggest-${key}`, query });
    if (clean) suggestions.push({ hunt: clean, reason });
  };

  // Your own flips: models you've sold at a profit, around what you paid
  const byQuery = {};
  for (const deal of deals) {
    if (!isSold(deal)) continue;
    const query = huntQueryFor(deal.title);
    const profit = dealProfit(deal, settings);
    if (!query || profit === null) continue;
    (byQuery[query] ??= []).push({ profit, paid: Number(deal.boughtFor) || 0 });
  }
  Object.entries(byQuery)
    .map(([query, list]) => ({
      query,
      count: list.length,
      profit: list.reduce((total, row) => total + row.profit, 0) / list.length,
      paid: list.reduce((total, row) => total + row.paid, 0) / list.length,
    }))
    .filter((row) => row.profit >= (settings?.minProfit ?? 0) && row.paid > 0)
    .sort((a, b) => b.profit * b.count - a.profit * a.count)
    .forEach((row) =>
      add(
        row.query,
        { minPrice: Math.round(row.paid * 0.6), maxPrice: Math.round(row.paid * 1.3) },
        `You've made £${Math.round(row.profit)} on average from ${row.count} ${row.count === 1 ? "sale" : "sales"}`
      )
    );

  // The price index: models whose auctions close well, hunted under that
  models
    .filter((model) => model.closes?.count >= MIN_CLOSES && model.closes.median > 0)
    .sort((a, b) => b.closes.count - a.closes.count)
    .forEach((model) => {
      const query = model.brand && !model.label.toLowerCase().startsWith(model.brand.toLowerCase()) ? `${model.brand} ${model.label}` : model.label;
      const close = Math.round(model.closes.median);
      add(
        query,
        { minPrice: Math.round(close * 0.3), maxPrice: Math.round(close * 0.7) },
        `${model.closes.count} auctions closed around £${close} lately`
      );
    });

  return suggestions.slice(0, MAX_SUGGESTIONS);
}
