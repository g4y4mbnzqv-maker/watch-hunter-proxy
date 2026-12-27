import { describe, expect, it } from "vitest";
import {
  MAX_HUNTS, cleanHunt, cleanHunts, conditionFilter, feedSections, huntParams, huntSummary, priceFilter, rankFeed,
  starterHunts, wantedWithHunts,
} from "@/lib/hunts";

describe("hunts", () => {
  it("tidies a hunt", () => {
    expect(cleanHunt({ query: "  Seiko   SKX007 ", minPrice: "300", maxPrice: "100", types: ["AUCTION", "nope"] })).toMatchObject({
      query: "Seiko SKX007", name: "Seiko SKX007", minPrice: 100, maxPrice: 300, types: ["AUCTION"], condition: "any", maxPay: null,
    });
    expect(cleanHunt({ query: "" })).toBeNull();
    expect(cleanHunt({ query: "Tissot", types: [] }).types).toEqual(["AUCTION", "BUY_IT_NOW"]);
  });

  it("drops repeats and keeps within the limit", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, query: `Watch ${i}` }));
    expect(cleanHunts(many)).toHaveLength(MAX_HUNTS);
    expect(cleanHunts([{ id: "a", query: "x" }, { id: "a", query: "y" }])).toHaveLength(1);
    expect(cleanHunts("nonsense")).toEqual([]);
  });

  it("starts from the wanted list and brands", () => {
    const hunts = starterHunts({ wanted: [{ query: "Seiko SKX007", maxPrice: 180 }], topBrands: ["Seiko", "Citizen"] });
    expect(hunts[0]).toMatchObject({ query: "Seiko SKX007", maxPrice: 180, maxPay: 180 });
    expect(hunts[1]).toMatchObject({ query: "Seiko", minPrice: 30 });
    expect(hunts).toHaveLength(3);
  });

  it("builds eBay filters", () => {
    expect(priceFilter({ minPrice: 40, maxPrice: 250 })).toBe("price:[40..250],priceCurrency:GBP");
    expect(priceFilter({ minPrice: 40 })).toBe("price:[40..],priceCurrency:GBP");
    expect(priceFilter({ maxPrice: 90 })).toBe("price:[..90],priceCurrency:GBP");
    expect(priceFilter({})).toBeNull();
    expect(conditionFilter("used")).toBe("conditions:{USED}");
    expect(conditionFilter("any")).toBeNull();
    const params = huntParams(cleanHunt({ query: "Orient", minPrice: 40, condition: "used", types: ["AUCTION"] }));
    expect(params.toString()).toBe("brand=Orient&types=AUCTION&min=40&condition=used");
  });

  it("describes a hunt", () => {
    expect(huntSummary(cleanHunt({ query: "Seiko", minPrice: 40, maxPrice: 200, types: ["AUCTION"], maxPay: 150 }))).toBe(
      "£40 to £200 · auctions · alert under £150"
    );
    expect(huntSummary(cleanHunt({ query: "Seiko" }))).toBe("any price");
  });

  it("adds hunts with a most-you'd-pay to the wanted list", () => {
    const hunts = cleanHunts([
      { id: "h1", query: "Tissot PRX", maxPay: 350 },
      { id: "h2", query: "Seiko SKX007", maxPay: 150 },
      { id: "h3", query: "Orient" },
    ]);
    const wanted = wantedWithHunts([{ id: "1", query: "Seiko SKX007", maxPrice: 180 }, { id: "hunt-old", query: "Gone", maxPrice: 1 }], hunts);
    expect(wanted).toEqual([
      { id: "1", query: "Seiko SKX007", maxPrice: 180 },
      { id: "hunt-h1", query: "Tissot PRX", maxPrice: 350 },
    ]);
  });

  it("ranks the feed best first", () => {
    const items = [
      { itemId: "a", status: "thin", profit: 10 },
      { itemId: "b", status: "deal", profit: 40 },
      { itemId: "c", status: "deal", profit: 90 },
      { itemId: "d", status: "unknown", profit: null },
      { itemId: "e", status: "check", profit: 70 },
    ];
    expect(rankFeed(items).map((item) => item.itemId)).toEqual(["c", "b", "e", "d", "a"]);
    const sections = feedSections(items);
    expect(sections.deals).toHaveLength(2);
    expect(sections.check.map((item) => item.itemId)).toEqual(["e", "d"]);
    expect(sections.rest).toHaveLength(1);
  });
});

describe("best deal ending soon", () => {
  const now = Date.parse("2026-12-27T20:00:00Z");
  const at = (minutes) => new Date(now + minutes * 60_000).toISOString();
  const items = [
    { itemId: "a", listingType: "AUCTION", endTime: at(8), profit: 40, status: "deal" },
    { itemId: "b", listingType: "AUCTION", endTime: at(4), profit: 75, status: "thin" },
    { itemId: "c", listingType: "AUCTION", endTime: at(5), profit: 200, status: "check" },
    { itemId: "d", listingType: "AUCTION", endTime: at(15), profit: 300, status: "deal" },
    { itemId: "e", listingType: "BUY_IT_NOW", endTime: null, profit: 500, status: "deal" },
    { itemId: "f", listingType: "AUCTION", endTime: at(-1), profit: 400, status: "deal" },
    { itemId: "g", listingType: "AUCTION", endTime: at(2), profit: null, status: "unknown" },
  ];

  it("picks the most profitable auction ending within 10 minutes", async () => {
    const { bestEndingDeal } = await import("@/lib/hunts");
    expect(bestEndingDeal(items, now)).toEqual({ item: items[1], others: 1 });
    expect(bestEndingDeal(items.slice(3), now)).toBeNull();
  });

  it("finds the next auction to end", async () => {
    const { nextEnding } = await import("@/lib/hunts");
    expect(nextEnding(items, now).itemId).toBe("g");
  });
});
