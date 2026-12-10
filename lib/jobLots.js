import { brandsInTitle } from "./brands";
import { extractModelRef } from "./models";
import { extractModelName } from "./nicknames";

// Job lots: bundles of several watches sold as one listing. They often go
// cheap because buyers can't judge them, and one good watch in the lot can
// cover the whole price.

// eBay searches that find job lots of wristwatches
export const JOB_LOT_QUERIES = ["watch job lot", "watches bundle", "wrist watches joblot"];

const LOT = /\bjob[- ]?lots?\b|\bjoblot\b|\bbundle\b|\bcollection of\b.*\bwatch|\blot of \d+\b|\b\d+\s?x\s?watch|\bwatches\s?x\s?\d+\b|\b\d{1,3}\s+(?:\w+\s+){0,2}watches\b/i;
// Lots of straps, boxes or parts alone aren't watches
const NOT_WATCHES = /\b(straps?|bands?|boxes|batteries|links|parts|movements?|dials?|tools?)\s+(job ?lot|bundle)\b|\bjob ?lot of (watch )?(straps?|boxes|batteries|parts|movements|dials|tools)\b|\bwatch (straps?|boxes|batteries|parts|tools) (job ?lot|bundle)\b/i;

export function isJobLot(title) {
  const text = String(title ?? "");
  return LOT.test(text) && !NOT_WATCHES.test(text);
}

// How many watches the title says are in the lot, or null. Counts over 200
// are more likely a reference or a year.
export function lotCount(title) {
  const text = String(title ?? "");
  const patterns = [
    /\blot of (\d{1,3})\b/i,
    /\b(\d{1,3})\s?x\s?(?:\w+\s+){0,2}watch/i,
    /\bwatches\s?x\s?(\d{1,3})\b/i,
    /\bx\s?(\d{1,3})\s+(?:\w+\s+){0,2}watches\b/i,
    /\b(\d{1,3})\s+(?:\w+\s+){0,2}watches\b/i,
    /\b(\d{1,3})\s+(?:\w+\s+){0,2}(?:job ?lot|bundle)\b/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const count = match && Number(match[1]);
    if (count >= 2 && count <= 200) return count;
  }
  return null;
}

// What the title says is in the lot: brands, and a model the app can price
export function lotContents(title) {
  const modelRef = extractModelRef(title);
  return {
    brands: brandsInTitle(title),
    modelRef,
    modelName: modelRef ? null : extractModelName(title),
    count: lotCount(title),
  };
}

// The price per watch, when the count is known
export function perWatch(totalCost, count) {
  return count ? Math.round((totalCost / count) * 100) / 100 : null;
}

// Whether the one watch the app can price would cover the whole lot on its
// own: its likely sale, after fees and postage, at least the lot's cost.
// Returns { resale, net, covers } or null when nothing in the lot is priced.
export function lotCover(item, settings) {
  const median = item.comps?.median;
  if (!(median > 0)) return null;
  const resale = Math.round(median * (settings.resalePercent / 100));
  const net = Math.round(resale - resale * (settings.sellingFeePercent / 100) - settings.postageOut);
  return { resale, net, covers: net >= item.totalCost };
}
