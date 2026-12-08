import { describe, expect, it } from "vitest";
import { landedCost, maxPriceAbroad, withImportCosts } from "@/lib/europe";
import { DEFAULT_SETTINGS, analyse } from "@/lib/profit";

describe("landedCost", () => {
  it("adds 20% VAT on price and postage up to £135", () => {
    expect(landedCost(100, 20)).toEqual({ goods: 120, vat: 24, handling: 0, total: 144, dutyMayApply: false });
  });
  it("adds a courier fee and flags duty over £135", () => {
    expect(landedCost(200, 15)).toEqual({ goods: 215, vat: 43, handling: 12, total: 270, dutyMayApply: true });
  });
  it("treats unknown postage as free", () => {
    expect(landedCost(50, null).total).toBe(60);
  });
});

describe("maxPriceAbroad", () => {
  it("turns a landed limit back into a price", () => {
    // 144 landed with £20 post is a £100 price
    expect(maxPriceAbroad(144, 20)).toBe(100);
  });
  it("allows for the courier fee above £135", () => {
    expect(maxPriceAbroad(270, 15)).toBe(200);
    expect(landedCost(maxPriceAbroad(400, 10), 10).total).toBeLessThanOrEqual(400);
  });
  it("never goes below zero", () => {
    expect(maxPriceAbroad(5, 20)).toBe(0);
  });
});

describe("profit on a European listing", () => {
  it("uses the landed cost", () => {
    const item = withImportCosts(
      { itemId: "1", title: "Seiko SKX007", currentBid: 100, postage: 20, totalCost: 120, listingType: "BUY_IT_NOW", comps: { median: 400, low: 300, high: 500, count: 8 } },
      "DE"
    );
    expect(item.totalCost).toBe(144);
    expect(item.abroad.name).toBe("Germany");
    const settings = { ...DEFAULT_SETTINGS, maxBudget: 0 };
    const result = analyse(item, settings);
    const uk = analyse({ ...item, abroad: undefined, totalCost: 120 }, settings);
    expect(uk.profit - result.profit).toBeCloseTo(24, 1);
    // Paying the most suggested still leaves the minimum profit
    const atMax = analyse(withImportCosts({ ...item, abroad: undefined, currentBid: result.maxBid }, "DE"), settings);
    expect(atMax.profit).toBeGreaterThanOrEqual(settings.minProfit - 1);
  });
});
