import { describe, expect, it } from "vitest";
import { breakEven, stockReminders } from "@/lib/stock";
import { DEFAULT_SETTINGS as PRIVATE_DEFAULTS } from "@/lib/profit";

// Worked figures here assume a business seller paying eBay's 13% fee
const DEFAULT_SETTINGS = { ...PRIVATE_DEFAULTS, sellingFeePercent: 13 };

const now = Date.parse("2026-11-30T12:00:00Z");
const deal = (overrides) => ({ id: "1", boughtOn: "2026-11-01", boughtFor: 120, soldFor: "", ...overrides });

describe("stock reminders", () => {
  it("nudges a watch bought over a week ago that isn't listed", () => {
    const [reminder] = stockReminders([deal({})], DEFAULT_SETTINGS, now);
    expect(reminder).toMatchObject({ kind: "unlisted", days: 29 });
    expect(stockReminders([deal({ boughtOn: "2026-11-27" })], DEFAULT_SETTINGS, now)).toEqual([]);
  });

  it("suggests 10% off a listing that hasn't sold in three weeks, ending in 9", () => {
    const [reminder] = stockReminders([deal({ listedOn: "2026-11-05", listedAt: 250 })], DEFAULT_SETTINGS, now);
    expect(reminder).toMatchObject({ kind: "stale", days: 25, suggestion: 219 });
  });

  it("never suggests going below break-even", () => {
    // £120 + £5 postage after 13% fees needs £144
    expect(breakEven(deal({}), DEFAULT_SETTINGS)).toBe(144);
    const [near] = stockReminders([deal({ listedOn: "2026-11-05", listedAt: 150 })], DEFAULT_SETTINGS, now);
    expect(near.suggestion).toBe(144);
    const [at] = stockReminders([deal({ listedOn: "2026-11-05", listedAt: 140 })], DEFAULT_SETTINGS, now);
    expect(at.suggestion).toBeNull();
  });

  it("ignores sold watches and fresh listings", () => {
    expect(stockReminders([deal({ soldFor: 200 }), deal({ listedOn: "2026-11-25", listedAt: 200 })], DEFAULT_SETTINGS, now)).toEqual([]);
  });
});

describe("watchlist refresh", async () => {
  const { longFinished } = await import("../app/client/useWatchlist");
  const now = Date.parse("2026-11-30T12:00:00Z");
  it("stops checking auctions that ended over six hours ago", () => {
    expect(longFinished({ listingType: "AUCTION", endTime: "2026-11-30T01:00:00Z" }, now)).toBe(true);
    expect(longFinished({ listingType: "AUCTION", endTime: "2026-11-30T09:00:00Z" }, now)).toBe(false);
    expect(longFinished({ listingType: "BUY_IT_NOW", endTime: null }, now)).toBe(false);
  });
});

describe("market price cuts", () => {
  const listed = deal({ listedOn: "2026-11-10", listedAt: 299 });

  it("suggests today's median, ending in 9", async () => {
    const { marketCut } = await import("@/lib/stock");
    const cut = marketCut(listed, DEFAULT_SETTINGS, 250);
    expect(cut).toMatchObject({ price: 249, median: 250, alreadyUnder: false });
  });

  it("says when the listing is already under the market", async () => {
    const { marketCut } = await import("@/lib/stock");
    expect(marketCut(listed, DEFAULT_SETTINGS, 320)).toMatchObject({ price: null, alreadyUnder: true });
  });

  it("never goes below break-even, and flags a thin profit", async () => {
    const { marketCut } = await import("@/lib/stock");
    const cut = marketCut(listed, DEFAULT_SETTINGS, 100);
    expect(cut.price).toBe(breakEven(listed, DEFAULT_SETTINGS));
    expect(cut).toMatchObject({ atFloor: true, belowTarget: true });
    expect(marketCut(listed, DEFAULT_SETTINGS, null)).toBeNull();
  });

  it("counts extra costs in break-even", () => {
    const serviced = deal({ extraCosts: [{ id: "a", what: "Service", amount: 80 }] });
    expect(breakEven(serviced, DEFAULT_SETTINGS)).toBeGreaterThan(breakEven(deal({}), DEFAULT_SETTINGS) + 80);
  });
});
