import { breakEven, targetPrice } from "./stock";
import { isSold } from "./dealLog";

const DAY_MS = 86_400_000;

// A plan for each watch still in stock: the price to list at, the least it
// can go for, and when to list it. timing is the price index's best day and
// time to end an auction, or null. median is today's eBay asking price for
// the model where known, by deal id.
export function flipPlans(deals, settings, { timing = null, medians = {}, now = Date.now() } = {}) {
  return deals
    .filter((deal) => !isSold(deal))
    .map((deal) => {
      const floor = breakEven(deal, settings);
      const target = targetPrice(deal, settings);
      const median = medians[deal.id] ?? null;
      // List at the market where it clears your target, else at the target
      const listAt = median && median > target ? Math.floor(median / 10) * 10 - 1 : target;
      const daysHeld = deal.boughtOn ? Math.max(Math.floor((now - Date.parse(deal.boughtOn)) / DAY_MS), 0) : null;
      const step = deal.listedOn ? "listed" : "to list";
      return {
        deal,
        floor,
        target,
        listAt: Math.max(listAt, floor),
        median,
        daysHeld,
        step,
        when: timing?.day && timing?.time ? `${timing.day.label}, ${timing.time.label.split(" (")[0].toLowerCase()}` : null,
      };
    })
    .sort((a, b) => (b.daysHeld ?? 0) - (a.daysHeld ?? 0));
}
