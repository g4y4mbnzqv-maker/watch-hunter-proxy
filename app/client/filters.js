import { formatGbp } from "../components/format";
import { sellerMark } from "@/lib/sellerNotes";
import { fitsGender } from "@/lib/caseDetails";
import { fitsMovement } from "@/lib/movement";
import { GRADES } from "@/lib/condition";

export const ALL_GRADES = GRADES.map((option) => option.key);

// Splits listings into those your filters keep and those they hide, with a
// count and a reason for each hidden one. Each hidden listing is counted
// once, under the first reason that applies.
export function applyFilters(items, { sellerNotes = {}, hideRisky, maxBudget, grades = ALL_GRADES, guaranteedOnly, gender = "all", movement = "all" }) {
  const mark = (item) => sellerMark(sellerNotes, item.seller);
  // A seller you trust is never hidden as risky
  const isRisky = (item) => hideRisky && mark(item) !== "trust" && item.sellerCheck?.level === "risky";
  const overBudget = (item) => maxBudget > 0 && item.totalCost > maxBudget;
  const counts = { avoided: 0, risky: 0, overBudget: 0, otherCondition: 0, notGuaranteed: 0, otherGender: 0, otherMovement: 0 };
  const shown = [];
  const hiddenItems = [];
  const hide = (item, key, reason) => {
    counts[key]++;
    hiddenItems.push({ ...item, hiddenReason: reason });
  };

  for (const item of items) {
    if (mark(item) === "avoid") hide(item, "avoided", "from a seller you avoid");
    else if (isRisky(item)) hide(item, "risky", "from a risky seller");
    else if (overBudget(item)) hide(item, "overBudget", `over your ${formatGbp(maxBudget)} limit`);
    else if (item.conditionCheck && !grades.includes(item.conditionCheck.grade)) hide(item, "otherCondition", "in a condition you've filtered out");
    else if (guaranteedOnly && !item.authenticityGuarantee) hide(item, "notGuaranteed", "without Authenticity Guarantee");
    else if (!fitsGender(item.title, gender)) hide(item, "otherGender", gender === "ladies" ? "not a ladies' watch" : "a ladies' watch");
    else if (!fitsMovement(item.title, movement)) hide(item, "otherMovement", movement === "battery" ? "an automatic or hand-wound watch" : "a quartz, solar or kinetic watch");
    else shown.push(item);
  }
  return { shown, hidden: counts, hiddenItems };
}

// The filters you have on, each with a label and how to turn it off, so
// the feed can show them as chips and nothing is hidden without saying
export function activeFilters({ hideRisky, maxBudget, grades = ALL_GRADES, guaranteedOnly, gender = "all", movement = "all" }) {
  const list = [];
  if (gender === "mens") list.push({ key: "gender", label: "Men's and unisex" });
  if (gender === "ladies") list.push({ key: "gender", label: "Ladies' only" });
  if (movement === "mechanical") list.push({ key: "movement", label: "Automatic or hand-wound" });
  if (movement === "battery") list.push({ key: "movement", label: "Quartz, solar or kinetic" });
  if (grades.length < ALL_GRADES.length) list.push({ key: "grades", label: `${grades.length} of ${ALL_GRADES.length} conditions` });
  if (guaranteedOnly) list.push({ key: "guaranteedOnly", label: "Authenticity Guarantee only" });
  if (hideRisky) list.push({ key: "hideRisky", label: "Risky sellers hidden", soft: true });
  if (maxBudget > 0) list.push({ key: "maxBudget", label: `Up to ${formatGbp(maxBudget)}`, soft: true });
  return list;
}
