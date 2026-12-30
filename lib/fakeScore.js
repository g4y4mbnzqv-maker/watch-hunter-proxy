import { brandFromTitle } from "./brands";
import { extractModelRef } from "./models";
import { extractModelName } from "./nicknames";
import { oftenFakedBrand, tooCheapAgainst } from "./fakes";

// Signs a listing may be a fake, each with a weight. Titles that admit it
// ("homage", "replica", "AAA") are already dropped by the search, so these
// are the quieter tells. Most apply only to brands that are often faked.
//
// Weights: 3 is strong on its own, 2 is worth a look, 1 adds to others.
// A score of 3 or more is "likely", 2 is "check".
export const LIKELY_SCORE = 3;
export const CHECK_SCORE = 2;

// Wording that hedges on whether it's real
const HEDGES =
  /\b(authenticity (unknown|not guaranteed|unverified)|can'?t (verify|guarantee|confirm)|cannot (verify|guarantee|confirm)|not sure if (it'?s )?(genuine|real|original)|unsure if (genuine|real)|no idea if (genuine|real)|believed to be genuine|assumed genuine|sold as seen|as found|untested authenticity)\b/i;
// Phrases that come up in copied fake listings
const SALES_TALK = /\b(high quality|top quality|best quality|luxury men'?s watch|brand new in box|limited edition 2\d{3}|super ?clone|mirror quality|swiss eta clone|asia automatic)\b/i;
// Model names: a title naming models from different lines is keyword
// stuffing, which genuine sellers rarely do
const MODEL_LINES = [
  /\bsubmariner\b/i, /\bdaytona\b/i, /\bdatejust\b/i, /\bday-?date\b/i, /\bgmt[- ]?master\b/i, /\bexplorer\b/i, /\byacht-?master\b/i,
  /\bseamaster\b/i, /\bspeedmaster\b/i, /\bconstellation\b/i, /\bnautilus\b/i, /\broyal oak\b/i, /\bnavitimer\b/i, /\bcarrera\b/i,
  /\bsantos\b/i, /\btank\b/i, /\bpanerai\b/i, /\bluminor\b/i,
];
const BRANDS = /\b(rolex|omega|cartier|breitling|tag heuer|patek|audemars|hublot|panerai|iwc|tudor)\b/gi;

// Shares of the cheapest comparable price
const VERY_CHEAP = 0.3;

export function fakeSignals(item, { sellerGroups = {}, now = Date.now() } = {}) {
  const title = item.title ?? "";
  const brand = oftenFakedBrand(item);
  const signals = [];
  const add = (weight, reason) => signals.push({ weight, reason });

  if (HEDGES.test(title)) add(2, `the title hedges on whether it's real ("${title.match(HEDGES)[0]}")`);

  const lines = MODEL_LINES.filter((pattern) => pattern.test(title)).length;
  const brands = new Set((title.match(BRANDS) ?? []).map((name) => name.toLowerCase())).size;
  if (lines >= 2 || brands >= 2) add(3, "the title names several models or brands, which copied fake listings do to show up in more searches");

  if (brand && !item.authenticityGuarantee) {
    if (SALES_TALK.test(title)) add(2, `sales talk often seen on fakes ("${title.match(SALES_TALK)[0]}")`);

    const feedback = item.seller?.feedbackScore;
    if (feedback !== undefined && feedback !== null) {
      if (feedback < 10) add(2, `a new seller (${feedback} feedback) selling ${brand}`);
      else if (feedback < 50) add(1, `a seller with little history (${feedback} feedback)`);
    }
    if (item.seller?.feedbackPercentage !== undefined && item.seller.feedbackPercentage < 97) {
      add(1, `${item.seller.feedbackPercentage}% positive feedback`);
    }

    const group = sellerGroups[item.seller?.username?.toLowerCase()];
    if (group?.sameModel >= 2) add(2, "the same seller has more than one of this model, which is rare for a genuine private seller");
    else if (group?.faked >= 3) add(1, `the same seller has ${group.faked} often-faked watches listed`);

    const against = tooCheapAgainst(item);
    const price = (item.currentBid ?? 0) + (item.postage ?? 0);
    if (against && price > 0) {
      if (item.listingType === "BUY_IT_NOW" && price < against.low * 0.5) {
        add(3, `priced under half the cheapest ${against.what} (£${Math.round(against.low).toLocaleString("en-GB")})`);
      } else if (item.listingType !== "BUY_IT_NOW") {
        // Still cheap close to the end means bidders don't trust it
        const hours = (Date.parse(item.endTime) - now) / 3_600_000;
        if (hours > 0 && hours <= 2 && item.bidCount > 0 && price < against.low * VERY_CHEAP) {
          add(2, "still very cheap with under 2 hours to go, which can mean bidders don't trust it");
        }
      }
    }

    if (item.condition && /^new/i.test(item.condition) && price > 0 && against && price < against.low * 0.6) {
      add(1, "sold as new well under the price of used ones");
    }
  }

  const score = signals.reduce((total, signal) => total + signal.weight, 0);
  return {
    score,
    level: score >= LIKELY_SCORE ? "likely" : score >= CHECK_SCORE ? "check" : null,
    reasons: signals.sort((a, b) => b.weight - a.weight).map((signal) => signal.reason),
  };
}

// For each seller in a batch: how many often-faked watches, and the most
// of one model. Keyed by lower-case username.
export function sellerGroups(items) {
  const groups = {};
  const models = {};
  for (const item of items) {
    const name = item.seller?.username?.toLowerCase();
    if (!name || !oftenFakedBrand(item)) continue;
    const group = (groups[name] ??= { faked: 0, sameModel: 0 });
    group.faked += 1;
    const ref = item.modelRef ?? extractModelRef(item.title ?? "") ?? extractModelName(item.title ?? "");
    const key = `${name}|${(brandFromTitle(item.title) ?? "").toLowerCase()}|${ref ?? ""}`;
    if (!ref) continue;
    models[key] = (models[key] ?? 0) + 1;
    group.sameModel = Math.max(group.sameModel, models[key]);
  }
  return groups;
}
