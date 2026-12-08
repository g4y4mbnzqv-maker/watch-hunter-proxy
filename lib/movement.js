// What drives the watch, from its title. An automatic and a quartz version
// of the same model can be priced very differently (a Seiko 5 automatic and
// a quartz Seiko, or a Tissot PRX in each), so the two are never compared.

// Checked in this order, so "auto quartz" counts as a kinetic. A bare
// "manual" is left out: "box and manual" means the instructions.
const MOVEMENTS = [
  ["springdrive", /\bspring[- ]?drive\b/i],
  ["kinetic", /\bkinetic\b|\bauto[- ]?quartz\b|\bautoquartz\b/i],
  ["solar", /\bsolar\b|\beco[- ]?drive\b/i],
  ["automatic", /\bautomatic\b|\bautomatique\b|\bautomatik\b|\bself[- ]?winding\b|\bauto\b(?![- ]?(date|day))/i],
  ["manual", /\bhand[- ]?(wind|winding|wound)\b|\bmanual[- ]?(wind|winding|wound)\b|\bmechanical\b/i],
  ["quartz", /\bquartz\b|\bnew battery\b|\bbattery (fitted|replaced|changed)\b/i],
];

// Movements that can stand in for each other when pricing: an automatic
// and a hand-wound version of a vintage model sell for much the same
const GROUP = {
  automatic: "mechanical",
  manual: "mechanical",
  springdrive: "springdrive",
  quartz: "quartz",
  solar: "solar",
  kinetic: "kinetic",
};

export const MOVEMENT_LABELS = {
  automatic: "Automatic",
  manual: "Hand-wound",
  springdrive: "Spring Drive",
  kinetic: "Kinetic",
  solar: "Solar",
  quartz: "Quartz",
};

// "automatic", "manual", "quartz", "solar", "kinetic", "springdrive", or
// null when the title doesn't say or says two things that don't agree
export function movementOf(title) {
  let text = String(title ?? "");
  const found = new Set();
  for (const [key, pattern] of MOVEMENTS) {
    if (!pattern.test(text)) continue;
    found.add(key);
    // "auto quartz" shouldn't also count as automatic and quartz
    text = text.replace(new RegExp(pattern.source, "gi"), " ");
  }
  // Solar and kinetic watches are quartz underneath, and often say so
  if (found.has("solar") || found.has("kinetic")) found.delete("quartz");
  const groups = new Set([...found].map((key) => GROUP[key]));
  if (groups.size !== 1) return null;
  // An automatic that's also hand-windable is still an automatic
  return found.has("automatic") ? "automatic" : [...found][0];
}

export function movementGroup(title) {
  const movement = movementOf(title);
  return movement ? GROUP[movement] : null;
}

// True when a comparable listing is plainly a different kind of movement.
// A title that doesn't say is never a clash.
export function movementsClash(group, title) {
  if (!group) return false;
  const other = movementGroup(title);
  return Boolean(other) && other !== group;
}

// The filter: "all", "mechanical" (automatic and hand-wound) or "battery"
// (quartz, solar and kinetic). Titles that don't say are always kept.
export const MOVEMENT_CHOICES = [
  ["all", "Any movement"],
  ["mechanical", "Automatic or hand-wound"],
  ["battery", "Quartz, solar or kinetic"],
];

const BATTERY = new Set(["quartz", "solar", "kinetic"]);

export function fitsMovement(title, choice) {
  if (!choice || choice === "all") return true;
  const group = movementGroup(title);
  if (!group) return true;
  if (choice === "mechanical") return group === "mechanical" || group === "springdrive";
  if (choice === "battery") return BATTERY.has(group);
  return true;
}
