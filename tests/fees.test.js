import { describe, expect, it } from "vitest";
import { buyerFeeFor, buyerProtectionFee, maxPriceWithFee, withCurrentFees } from "@/lib/fees";
import { analyse, DEFAULT_SETTINGS } from "@/lib/profit";

describe("buyer protection fee", () => {
  it("follows eBay UK's bands", () => {
    expect(buyerProtectionFee(10)).toBe(0.8);
    expect(buyerProtectionFee(20)).toBe(1.5);
    expect(buyerProtectionFee(100)).toBe(4.7);
    expect(buyerProtectionFee(300)).toBe(12.7);
    expect(buyerProtectionFee(500)).toBe(16.7);
    expect(buyerProtectionFee(7500)).toBe(86.7);
    expect(buyerProtectionFee(0)).toBe(0);
  });

  it("applies only to UK private sellers", () => {
    const item = { currentBid: 100, seller: { accountType: "INDIVIDUAL" } };
    expect(buyerFeeFor(item)).toBe(4.7);
    expect(buyerFeeFor({ ...item, seller: { accountType: "BUSINESS" } })).toBe(0);
    expect(buyerFeeFor({ ...item, seller: {} })).toBe(0);
    expect(buyerFeeFor({ ...item, abroad: { country: "DE" } })).toBe(0);
  });

  it("finds the highest price that fits a limit with the fee", () => {
    const price = maxPriceWithFee(110, 5);
    expect(price + 5 + buyerProtectionFee(price)).toBeLessThanOrEqual(110);
    expect(price + 1 + 5 + buyerProtectionFee(price + 1)).toBeGreaterThan(110);
    expect(maxPriceWithFee(3, 5)).toBe(0);
  });
});

describe("selling fee defaults", () => {
  it("charges no selling fee by default and counts the buyer fee", () => {
    const item = { currentBid: 100, postage: 5, comps: { median: 200, count: 10, low: 150, high: 250 }, title: "Seiko 5" };
    const business = analyse(item, DEFAULT_SETTINGS);
    expect(business.sellingFees).toBe(0);
    expect(business.buyerFee).toBe(0);
    const privateSeller = analyse({ ...item, seller: { accountType: "INDIVIDUAL" } }, DEFAULT_SETTINGS);
    expect(privateSeller.buyerFee).toBe(4.7);
    expect(privateSeller.profit).toBe(Math.round((business.profit - 4.7) * 100) / 100);
    expect(privateSeller.maxBid).toBeLessThan(business.maxBid);
  });

  it("moves the old 13% default to 0% once and keeps typed figures", () => {
    expect(withCurrentFees({ sellingFeePercent: 13, minProfit: 40 }, DEFAULT_SETTINGS)).toMatchObject({
      sellingFeePercent: 0,
      minProfit: 40,
      feeVersion: 2,
    });
    expect(withCurrentFees({ sellingFeePercent: 10 }, DEFAULT_SETTINGS).sellingFeePercent).toBe(10);
    expect(withCurrentFees({ sellingFeePercent: 13, feeVersion: 2 }, DEFAULT_SETTINGS).sellingFeePercent).toBe(13);
    expect(withCurrentFees(undefined, DEFAULT_SETTINGS).sellingFeePercent).toBe(0);
  });
});
