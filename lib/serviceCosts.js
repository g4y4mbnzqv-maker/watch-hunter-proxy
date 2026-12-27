// Work a listing says the watch needs, priced from your Settings, so the
// profit allows for it before you bid. Only what the title says counts: a
// watch described as running isn't assumed to need a service.

export const SERVICE_DEFAULTS = { batteryCost: 10, serviceCost: 100, crystalCost: 30 };

const NEEDS = [
  { key: "battery", setting: "batteryCost", label: "Battery", test: /\b(needs?|new|requires?|flat|dead)\s+(a\s+)?batter(y|ies)\b|\bbattery\s+(needed|required|flat|dead)\b/i },
  {
    key: "service",
    setting: "serviceCost",
    label: "Service",
    test: /\b(needs?|requires?|due)\s+(a\s+)?(service|servicing|clean)\b|\bservice\s+(needed|required|due)\b|\bnot\s+running\b|\bstops?\b|\bstopping\b|\b(running|runs)\s+(fast|slow)\b|\bloses?\s+time\b|\bgains?\s+time\b/i,
  },
  { key: "crystal", setting: "crystalCost", label: "Crystal", test: /\b(cracked|chipped|scratched|damaged|broken)\s+(crystal|glass)\b|\b(crystal|glass)\s+(cracked|chipped|damaged|broken)\b/i },
];

// { total, items: [{ key, label, amount }] } for a listing
export function serviceCostsFor(item, settings = {}) {
  const text = `${item?.title ?? ""} ${item?.condition ?? ""}`;
  const items = [];
  for (const need of NEEDS) {
    // A watch that needs a battery is quartz, so a service on top is unlikely
    if (need.key === "service" && items.some((entry) => entry.key === "battery")) continue;
    if (!need.test.test(text)) continue;
    const amount = Number(settings[need.setting] ?? SERVICE_DEFAULTS[need.setting]) || 0;
    if (amount > 0) items.push({ key: need.key, label: need.label, amount });
  }
  return { total: items.reduce((sum, entry) => sum + entry.amount, 0), items };
}
