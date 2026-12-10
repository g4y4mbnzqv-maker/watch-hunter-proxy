import { describe, expect, it } from "vitest";
import { isJobLot, lotContents, lotCount, lotCover, perWatch } from "@/lib/jobLots";
import { brandsInTitle } from "@/lib/brands";
import { DEFAULT_SETTINGS } from "@/lib/profit";

describe("job lots", () => {
  it.each([
    ["Job lot of 10 vintage watches Seiko Citizen", true],
    ["Watch joblot spares or repairs", true],
    ["Bundle of mens wrist watches", true],
    ["15 assorted ladies watches", true],
    ["Watches x 20 mixed", true],
    ["Seiko SKX007 diver", false],
    ["Job lot of watch straps 20mm", false],
    ["Watch boxes job lot", false],
  ])("%s is a lot: %s", (title, expected) => {
    expect(isJobLot(title)).toBe(expected);
  });

  it("reads the count", () => {
    expect(lotCount("Job lot of 10 vintage watches")).toBe(10);
    expect(lotCount("15 assorted ladies watches")).toBe(15);
    expect(lotCount("Watches x 20 mixed")).toBe(20);
    expect(lotCount("6 x mechanical watches")).toBe(6);
    expect(lotCount("Watch job lot spares")).toBeNull();
    expect(lotCount("1970 watches job lot")).toBeNull();
  });

  it("names every brand once, longest first", () => {
    expect(brandsInTitle("Job lot Seiko, Citizen and Timex watches")).toEqual(expect.arrayContaining(["Seiko", "Citizen", "Timex"]));
    expect(brandsInTitle("Grand Seiko and Casio")).toEqual(expect.arrayContaining(["Grand Seiko", "Casio"]));
    expect(brandsInTitle("Grand Seiko and Casio")).not.toContain("Seiko");
  });

  it("finds a model to price", () => {
    expect(lotContents("Job lot 5 watches inc Seiko SKX007")).toMatchObject({ modelRef: "SKX007", count: 5 });
  });

  it("works out per watch and whether one watch covers the lot", () => {
    expect(perWatch(100, 8)).toBe(12.5);
    expect(perWatch(100, null)).toBeNull();
    const settings = { ...DEFAULT_SETTINGS, resalePercent: 80, sellingFeePercent: 10, postageOut: 5 };
    expect(lotCover({ totalCost: 150, comps: { median: 300 } }, settings)).toEqual({ resale: 240, net: 211, covers: true });
    expect(lotCover({ totalCost: 250, comps: { median: 300 } }, settings).covers).toBe(false);
    expect(lotCover({ totalCost: 100, comps: null }, settings)).toBeNull();
  });
});
