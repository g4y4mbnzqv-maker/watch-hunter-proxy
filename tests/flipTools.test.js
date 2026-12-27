import { describe, expect, it } from "vitest";
import { huntQueryFor, suggestHunts } from "@/lib/huntSuggest";
import { monthlyReport, reportMonths, reportText } from "@/lib/report";
import { flipPlans } from "@/lib/flipPlan";
import { alertCandidates, alertTargets, cleanHunts } from "@/lib/hunts";
import { notificationFor } from "@/lib/alerts";
import { DEFAULT_SETTINGS } from "@/lib/profit";

const settings = DEFAULT_SETTINGS;
const sold = (title, boughtFor, soldFor, soldOn = "2026-12-10", extra = {}) => ({
  id: title + soldOn, title, boughtFor, soldFor, soldOn, boughtOn: "2026-12-01", platform: "ebay", postageOut: 5, ...extra,
});

describe("hunt suggestions", () => {
  it("names a hunt from a title", () => {
    expect(huntQueryFor("Seiko SKX007 diver automatic")).toBe("Seiko SKX007");
    expect(huntQueryFor("Lovely Tissot watch")).toBe("Tissot");
  });

  it("suggests models you've flipped well and busy index models", () => {
    const deals = [sold("Seiko SKX007 diver", 120, 220), sold("Seiko SKX007 auto", 130, 210), sold("Casio F91W", 10, 12)];
    const models = [{ label: "SRPD55", brand: "Seiko", closes: { count: 9, median: 200 } }, { label: "Thin", brand: "X", closes: { count: 1, median: 50 } }];
    const list = suggestHunts({ deals, models, hunts: [], settings });
    expect(list[0].hunt).toMatchObject({ query: "Seiko SKX007", minPrice: 75, maxPrice: 163 });
    expect(list[0].reason).toMatch(/2 sales/);
    expect(list[1].hunt).toMatchObject({ query: "Seiko SRPD55", minPrice: 60, maxPrice: 140 });
    expect(list).toHaveLength(2);
  });

  it("skips what a hunt already covers", () => {
    const deals = [sold("Seiko SKX007 diver", 120, 220)];
    const hunts = cleanHunts([{ query: "seiko skx007" }]);
    expect(suggestHunts({ deals, hunts, settings })).toEqual([]);
  });
});

describe("monthly report", () => {
  const deals = [
    sold("Seiko A", 100, 200, "2026-12-03", { hours: 2 }),
    sold("Seiko B", 100, 90, "2026-12-20", { hours: 1 }),
    sold("Seiko C", 50, 120, "2026-11-20"),
    { id: "x", title: "Unsold", boughtFor: 60, boughtOn: "2026-12-15" },
  ];

  it("lists months newest first", () => {
    expect(reportMonths(deals)).toEqual(["2026-12", "2026-11"]);
  });

  it("totals a month", () => {
    const report = monthlyReport(deals, settings, "2026-12");
    expect(report).toMatchObject({ label: "December 2026", sold: 2, bought: 4, profit: 80, hours: 3, revenue: 290 });
    expect(report.best.deal.title).toBe("Seiko A");
    expect(report.worst.profit).toBe(-15);
    expect(reportText(report)).toContain("Profit £80 from £290 of sales");
  });
});

describe("flip planner", () => {
  it("plans each watch in stock, oldest first", () => {
    const deals = [
      { id: "a", title: "A", boughtFor: 100, boughtOn: "2026-12-01" },
      { id: "b", title: "B", boughtFor: 50, boughtOn: "2026-11-01", listedOn: "2026-11-10" },
      sold("C", 10, 20),
    ];
    const timing = { day: { label: "Sunday" }, time: { label: "Evening (5pm to 10pm)" } };
    const plans = flipPlans(deals, settings, { timing, medians: { a: 250 }, now: Date.parse("2026-12-27") });
    expect(plans.map((plan) => plan.deal.id)).toEqual(["b", "a"]);
    expect(plans[1]).toMatchObject({ floor: 105, target: 135, listAt: 249, step: "to list", when: "Sunday, evening" });
    expect(plans[0]).toMatchObject({ listAt: plans[0].target, step: "listed", daysHeld: 56 });
  });
});

describe("scheduled hunts", () => {
  it("searches hunts when there are any, else brands", () => {
    expect(alertTargets(null, ["Seiko"])).toEqual([{ scope: "Seiko", label: "Seiko", brand: "Seiko", query: "Seiko", types: ["BUY_IT_NOW"], range: {} }]);
    const hunts = [{ id: "h", query: "Tissot PRX", name: "PRX", minPrice: 100, types: ["AUCTION", "BUY_IT_NOW"] }, { id: "p", query: "x", paused: true }];
    const [target] = alertTargets(hunts, ["Seiko"]);
    expect(target).toMatchObject({ scope: "hunt:h", label: "PRX", query: "Tissot PRX", types: ["AUCTION", "BUY_IT_NOW"], range: { minPrice: 100 } });
    expect(alertTargets(hunts, [], { quick: true })[0].types).toEqual(["BUY_IT_NOW"]);
    expect(alertTargets([{ id: "a", query: "y", types: ["AUCTION"] }], [], { quick: true })).toEqual([]);
  });

  it("prices Buy It Now and auctions near their end", () => {
    const now = Date.parse("2026-12-27T12:00:00Z");
    const items = [
      { itemId: "1", listingType: "BUY_IT_NOW" },
      { itemId: "2", listingType: "AUCTION", endTime: "2026-12-27T14:00:00Z" },
      { itemId: "3", listingType: "AUCTION", endTime: "2026-12-28T14:00:00Z" },
    ];
    expect(alertCandidates(items, now).map((item) => item.itemId)).toEqual(["1", "2"]);
  });

  it("names the hunt in the notification", () => {
    const note = notificationFor({ profit: 60, title: "Tissot PRX", totalCost: 200, resale: 300, listingType: "AUCTION", hunt: "PRX", url: "u", itemId: "1" });
    expect(note.title).toBe("£60 profit (PRX): Tissot PRX");
    expect(note.body).toMatch(/^Auction ending soon/);
  });
});
