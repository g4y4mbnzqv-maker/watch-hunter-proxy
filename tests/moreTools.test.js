import { describe, expect, it } from "vitest";
import { listingKey, relistOffer, sellerCounts, trackListings } from "@/lib/relist";
import { serviceCostsFor } from "@/lib/serviceCosts";
import { frankenChecks } from "@/lib/franken";
import { auctionCalendar, tonightsPlan } from "@/lib/ics";
import { addBid, bidSummary, settleBid, updateLastBids } from "@/lib/bidLog";
import { stockValue } from "@/lib/flipPlan";
import { analyse, DEFAULT_SETTINGS } from "@/lib/profit";

const now = Date.parse("2026-12-27T18:00:00Z");
const at = (hours) => new Date(now + hours * 3_600_000).toISOString();

describe("relisted watches", () => {
  const old = { itemId: "1", title: "Seiko SKX007 Diver!", seller: { username: "Bob" }, totalCost: 150, endTime: at(-48) };
  it("spots a watch back up under a new item number", () => {
    const { history } = trackListings({}, [old], now - 72 * 3_600_000);
    const again = { ...old, itemId: "2", title: "seiko skx007 diver", totalCost: 140, endTime: at(5) };
    const { relisted, history: next } = trackListings(history, [again], now);
    expect(relisted).toEqual({ 2: { price: 150, endedOn: at(-48).slice(0, 10) } });
    expect(next[listingKey(again)].itemId).toBe("2");
    expect(trackListings(next, [again], now).relisted).toEqual({});
  });

  it("ignores the same watch seen again, and live listings", () => {
    const live = { ...old, endTime: at(2) };
    const { history } = trackListings({}, [live], now);
    expect(trackListings(history, [{ ...live, itemId: "3" }], now).relisted).toEqual({});
  });

  it("suggests an offer and counts sellers", () => {
    expect(relistOffer({ listingType: "BUY_IT_NOW", currentBid: 200, maxBid: 160 })).toBe(160);
    expect(relistOffer({ listingType: "BUY_IT_NOW", currentBid: 200, maxBid: 300 })).toBe(170);
    expect(relistOffer({ listingType: "AUCTION", currentBid: 200 })).toBeNull();
    expect(sellerCounts([{ seller: { username: "a" } }, { seller: { username: "a" } }, { seller: { username: "b" } }, {}])).toEqual({ a: 2, b: 1 });
  });
});

describe("service costs", () => {
  it("prices only what the listing says", () => {
    expect(serviceCostsFor({ title: "Seiko quartz needs battery" })).toEqual({ total: 10, items: [{ key: "battery", label: "Battery", amount: 10 }] });
    expect(serviceCostsFor({ title: "Seiko 6309 runs fast, scratched crystal" }, { serviceCost: 90, crystalCost: 25 }).total).toBe(115);
    expect(serviceCostsFor({ title: "Seiko 6309 not running" }).items[0].key).toBe("service");
    expect(serviceCostsFor({ title: "Seiko 6309 fully serviced, running well" }).total).toBe(0);
    expect(serviceCostsFor({ title: "Seiko quartz needs new battery not running" }).items.map((entry) => entry.key)).toEqual(["battery"]);
  });

  it("comes off the profit", () => {
    const item = { title: "Seiko 6309 needs service", currentBid: 100, postage: 0, comps: { median: 300, count: 10, low: 250, high: 350 } };
    const plain = analyse({ ...item, title: "Seiko 6309" }, DEFAULT_SETTINGS);
    const needs = analyse(item, DEFAULT_SETTINGS);
    expect(plain.profit - needs.profit).toBe(100);
    expect(needs.serviceCosts.total).toBe(100);
    expect(plain.serviceCosts).toBeNull();
  });
});

describe("Seiko frankenwatch checks", () => {
  it("gives checks for Seikos, with the movement tell and modded words", () => {
    const skx = frankenChecks({ title: "Seiko SKX007 diver" });
    expect(skx.movement).toMatch(/7S26 doesn't hack/);
    expect(skx.modded).toBeNull();
    expect(frankenChecks({ title: "Seiko 6309-7040 Turtle NH35 mod" })).toMatchObject({ modded: "NH35", movement: expect.stringMatching(/6309/) });
    expect(frankenChecks({ title: "Seiko SRPE93 Turtle" }).movement).toMatch(/4R36 hacks/);
    expect(frankenChecks({ title: "Seiko 6309 Turtle needs service" }).movement).toMatch(/6309/);
    expect(frankenChecks({ title: "Citizen Eco-Drive" })).toBeNull();
  });
});

describe("tonight's auctions", () => {
  const items = [
    { itemId: "b", title: "B, with comma", listingType: "AUCTION", endTime: at(3), status: "deal", totalCost: 80, maxBid: 120, url: "u" },
    { itemId: "a", title: "A", listingType: "AUCTION", endTime: at(1), status: "deal", totalCost: 50, maxBid: 0 },
    { itemId: "c", title: "C", listingType: "AUCTION", endTime: at(20), status: "deal" },
    { itemId: "d", title: "D", listingType: "AUCTION", endTime: at(2), status: "thin" },
    { itemId: "e", title: "E", listingType: "BUY_IT_NOW", status: "deal" },
  ];
  it("lists profitable auctions ending soon, soonest first", () => {
    expect(tonightsPlan(items, { now }).map((item) => item.itemId)).toEqual(["a", "b"]);
  });
  it("makes a calendar with a reminder before each end", () => {
    const ics = auctionCalendar(tonightsPlan(items, { now }), { now });
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("DTSTART:20261227T205500Z");
    expect(ics).toContain("SUMMARY:Auction ends: B\\, with comma");
    expect(ics).toContain("Bid up to £120.");
  });
});

describe("bid log", () => {
  it("records bids, results and how far out the estimates ran", () => {
    let log = {};
    for (let i = 0; i < 5; i++) {
      log = addBid(log, { itemId: `${i}`, title: `W${i}`, endTime: at(-1), resale: 200, resaleSource: "comps", currentBid: 100 }, 150, now);
      log = settleBid(log, `${i}`, i < 2 ? "won" : "lost", 180);
    }
    log = addBid(log, { itemId: "open", title: "Open", endTime: at(1), currentBid: 50 }, 90, now);
    log = addBid(log, { itemId: "wait", title: "Wait", endTime: at(-2) }, 90, now);
    log = updateLastBids(log, [{ itemId: "open", currentBid: 70 }]);
    expect(log.open.lastBid).toBe(70);
    const summary = bidSummary(log, { now, resalePercent: 85 });
    expect(summary.open.map((entry) => entry.itemId)).toEqual(["open"]);
    expect(summary.awaiting.map((entry) => entry.itemId)).toEqual(["wait"]);
    expect(summary).toMatchObject({ won: 2, winRate: 40, accuracy: { ratio: 0.9, count: 5 }, suggestedPercent: 77 });
  });
});

describe("stock value", () => {
  it("values stock the index can price", () => {
    const plans = [{ deal: { boughtFor: 100 }, median: 200 }, { deal: { boughtFor: 50 }, median: null }];
    expect(stockValue(plans, { resalePercent: 85 })).toEqual({ count: 2, valued: 1, paid: 150, worth: 170, gain: 70 });
  });
});
