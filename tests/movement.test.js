import { describe, expect, it } from "vitest";
import { fitsMovement, movementGroup, movementOf, movementsClash } from "@/lib/movement";
import { caseDetails } from "@/lib/caseDetails";

describe("movementOf", () => {
  it.each([
    ["Seiko 5 SNK809 Automatic Military Watch", "automatic"],
    ["Tissot PRX Powermatic 80 auto 40mm", "automatic"],
    ["Seiko SKX007 self-winding diver", "automatic"],
    ["Vintage Smiths hand wound gents watch", "manual"],
    ["Omega De Ville manual wind 1960s", "manual"],
    ["Tissot PRX Quartz T137.410", "quartz"],
    ["Casio watch, new battery fitted", "quartz"],
    ["Citizen Eco-Drive BM8180", "solar"],
    ["Seiko Solar Quartz SNE", "solar"],
    ["Seiko Kinetic SKA371", "kinetic"],
    ["Seiko Auto Quartz 5M42", "kinetic"],
    ["Grand Seiko Spring Drive SBGA211", "springdrive"],
  ])("%s is %s", (title, expected) => {
    expect(movementOf(title)).toBe(expected);
  });

  it("returns null when the title doesn't say, or says two things", () => {
    expect(movementOf("Seiko SKX007 diver")).toBeNull();
    expect(movementOf("Seiko watch, boxed with manual")).toBeNull();
    expect(movementOf("Seiko automatic or quartz job lot")).toBeNull();
    expect(movementOf("Casio auto date watch")).toBeNull();
  });

  it("treats automatic and hand-wound as one group", () => {
    expect(movementGroup("Seiko automatic hand winding 4R36")).toBe("mechanical");
  });
});

describe("comparisons", () => {
  it("clashes only when both titles say different things", () => {
    const group = movementGroup("Tissot PRX automatic");
    expect(movementsClash(group, "Tissot PRX quartz 40mm")).toBe(true);
    expect(movementsClash(group, "Tissot PRX 40mm")).toBe(false);
    expect(movementsClash(group, "Tissot PRX Powermatic automatic")).toBe(false);
    expect(movementsClash(null, "Tissot PRX quartz")).toBe(false);
  });

  it("is part of the case details used for comparables", () => {
    expect(caseDetails("Tissot PRX quartz 40mm").movement).toBe("quartz");
  });
});

describe("fitsMovement", () => {
  it("keeps titles that don't say", () => {
    expect(fitsMovement("Seiko SKX007", "mechanical")).toBe(true);
    expect(fitsMovement("Seiko SKX007", "battery")).toBe(true);
  });
  it("filters by group", () => {
    expect(fitsMovement("Seiko quartz diver", "mechanical")).toBe(false);
    expect(fitsMovement("Seiko automatic diver", "battery")).toBe(false);
    expect(fitsMovement("Citizen Eco-Drive", "battery")).toBe(true);
    expect(fitsMovement("Seiko quartz diver", "all")).toBe(true);
  });
});
