import { describe, expect, it } from "vitest";
import { ebaySearchLinks, pricingTitle, seikoModel } from "@/lib/seikoModels";

describe("Seiko caseback models", () => {
  it("finds a model however the reference is typed", () => {
    expect(seikoModel("6309-7040")).toMatchObject({ ref: "6309-7040", name: "Turtle" });
    expect(seikoModel("6309 7040")?.name).toBe("Turtle");
    expect(seikoModel("63097040")?.name).toBe("Turtle");
    expect(seikoModel("6105-8110")?.name).toBe("Captain Willard");
    expect(seikoModel("7s26-0020")?.name).toBe("SKX007");
    expect(seikoModel("1234-5678")).toBeNull();
    expect(seikoModel("")).toBeNull();
  });

  it("builds the pricing title and eBay links", () => {
    expect(pricingTitle(seikoModel("6309-7040"))).toBe("Seiko 6309-7040 Turtle");
    expect(pricingTitle(seikoModel("7S26-0020"))).toBe("Seiko SKX007");
    const links = ebaySearchLinks(seikoModel("6309-7040"));
    expect(links.forSale).toContain("_nkw=Seiko%206309-7040%20Turtle");
    expect(links.sold).toContain("LH_Sold=1");
  });
});
