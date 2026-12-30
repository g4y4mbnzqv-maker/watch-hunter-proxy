import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { isMisfiledWatch, searchListings } from "@/lib/ebay";
import { alertTargets, cleanHunt, cleanPostcode, huntParams, huntSummary, pickupFilter } from "@/lib/hunts";
import { fakeSignals, sellerGroups } from "@/lib/fakeScore";
import { applyFilters, isNotForMe } from "@/app/client/filters";
import { listingKey } from "@/lib/relist";
import { elsewhereLinks, elsewhereQuery } from "@/lib/elsewhere";
import { fromEtsy, postPrice } from "@/lib/otherSites";
import { overlookedReasons } from "@/lib/overlooked";

beforeAll(() => {
  process.env.EBAY_CLIENT_ID = "id";
  process.env.EBAY_CLIENT_SECRET = "secret";
});
afterEach(() => vi.unstubAllGlobals());

const summary = (id, title, extra = {}) => ({
  itemId: id,
  title,
  itemWebUrl: `https://www.ebay.co.uk/itm/${id}`,
  price: { value: "50.00", currency: "GBP" },
  buyingOptions: ["AUCTION"],
  itemEndDate: new Date(Date.now() + 3_600_000).toISOString(),
  itemLocation: { country: "GB" },
  seller: { username: "s", feedbackScore: 100, feedbackPercentage: "99.5" },
  categories: [{ categoryName: "Wristwatches" }],
  ...extra,
});

function stubEbay(pageFor) {
  const searches = [];
  vi.stubGlobal("fetch", async (input) => {
    const url = new URL(String(input));
    if (url.pathname.includes("oauth2")) return Response.json({ access_token: "t", expires_in: 7200 });
    if (url.pathname.endsWith("get_default_category_tree_id")) return Response.json({ categoryTreeId: "3" });
    if (url.pathname.includes("get_category_suggestions"))
      return Response.json({ categorySuggestions: [{ category: { categoryId: "31387", categoryName: "Wristwatches" } }] });
    searches.push(url);
    return Response.json(pageFor(url));
  });
  return searches;
}

describe("deeper eBay hunts", () => {
  it("reads three pages and newly listed auctions when deep", async () => {
    const searches = stubEbay((url) => {
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const sort = url.searchParams.get("sort");
      return { total: 140, itemSummaries: [summary(`${sort}-${offset}`, `Deepsearch Seiko ${sort} ${offset}`)] };
    });
    const { items } = await searchListings("deepsearch", { types: ["AUCTION"], typos: false, pages: 3 });
    const keys = searches.map((url) => `${url.searchParams.get("sort")}|${url.searchParams.get("offset") ?? 0}`).sort();
    expect(keys).toEqual(["endingSoonest|0", "endingSoonest|100", "endingSoonest|50", "newlyListed|0"]);
    expect(items).toHaveLength(4);
  });

  it("stops when eBay has no more results", async () => {
    const searches = stubEbay(() => ({ total: 30, itemSummaries: [summary("one", "Shortsearch Seiko")] }));
    await searchListings("shortsearch", { types: ["BUY_IT_NOW"], typos: false, pages: 3 });
    expect(searches).toHaveLength(1);
  });

  it("searches every category for misfiled watches, and filters collection and charity listings", async () => {
    const searches = stubEbay(() => ({
      total: 3,
      itemSummaries: [
        summary("a", "Vintage Seiko watch from house clearance", { categories: [{ categoryName: "Vintage & Antique Jewellery" }] }),
        summary("b", "Seiko watch strap 20mm", { categories: [{ categoryName: "Other Jewellery" }] }),
        summary("c", "Seiko SKX007 watch", { categories: [{ categoryName: "Wristwatches" }] }),
      ],
    }));
    const { items } = await searchListings("misfiledsearch", { types: ["AUCTION"], typos: false, anyCategory: true });
    expect(searches[0].searchParams.get("category_ids")).toBeNull();
    expect(searches[0].searchParams.get("q")).toContain("watch");
    expect(items.map((item) => item.itemId)).toEqual(["a"]);
    expect(items[0].misfiled).toBe("Vintage & Antique Jewellery");

    const local = stubEbay(() => ({ total: 1, itemSummaries: [summary("d", "Pickupsearch Seiko")] }));
    const found = await searchListings("pickupsearch", { types: ["AUCTION"], typos: false, pickup: { postcode: "ls1 4ap", miles: 10 } });
    expect(local[0].searchParams.get("filter")).toContain("deliveryOptions:{SELLER_ARRANGED_LOCAL_PICKUP},pickupCountry:GB,pickupPostalCode:LS14AP,pickupRadius:10");
    expect(found.items[0].pickup).toBe(true);

    const charity = stubEbay(() => ({ total: 1, itemSummaries: [summary("e", "Charitysearch Seiko")] }));
    const given = await searchListings("charitysearch", { types: ["AUCTION"], typos: false, charity: true });
    expect(charity[0].searchParams.get("filter")).toContain("charityOnly:true");
    expect(given.items[0].charity).toBe(true);
  });

  it("knows a misfiled watch", () => {
    expect(isMisfiledWatch({ title: "Old watch", categories: [{ categoryName: "Clocks" }] })).toBe(false);
    expect(isMisfiledWatch({ title: "Gents watch Omega", categories: [{ categoryName: "Men's Accessories" }] })).toBe(true);
  });
});

describe("hunt scopes", () => {
  it("tidies postcodes and builds the pickup filter", () => {
    expect(cleanPostcode("sw1a 1aa")).toBe("SW1A1AA");
    expect(cleanPostcode("nonsense")).toBeNull();
    expect(pickupFilter({ postcode: "M1 1AE", miles: 99 })).toContain("pickupRadius:25");
    expect(pickupFilter({ postcode: "" })).toBeNull();
  });

  it("keeps scope in hunts, params, summaries and alerts", () => {
    const hunt = cleanHunt({ query: "Seiko", scope: "collection", miles: 10 });
    expect(hunt).toMatchObject({ scope: "collection", miles: 10 });
    expect(cleanHunt({ query: "Seiko", scope: "moon" }).scope).toBe("watches");
    const params = huntParams(hunt, { deep: true, postcode: "ls1 4ap" });
    expect(Object.fromEntries(params)).toMatchObject({ scope: "collection", miles: "10", postcode: "LS14AP", deep: "1" });
    expect(huntSummary(hunt)).toContain("collect within 10 miles");
    expect(Object.fromEntries(huntParams(cleanHunt({ query: "Seiko" })))).not.toHaveProperty("scope");
    const targets = alertTargets([hunt, { query: "Omega", scope: "anywhere" }], []);
    expect(targets).toHaveLength(1);
    expect(targets[0].range.anyCategory).toBe(true);
  });

  it("explains why misfiled and collection-only listings are easy to miss", () => {
    const reasons = overlookedReasons({ title: "A long enough title for a watch", images: ["a", "b"], misfiled: "Clocks", pickup: true, postage: null });
    expect(reasons).toEqual(["it's filed under Clocks, not Watches", "it's collection only"]);
  });
});

describe("fake score", () => {
  const rolex = (extra = {}) => ({
    itemId: "r",
    title: "Rolex Submariner 116610",
    listingType: "BUY_IT_NOW",
    currentBid: 900,
    postage: 10,
    seller: { username: "Bob", feedbackScore: 400, feedbackPercentage: 99.9 },
    comps: { low: 6000, median: 8000, count: 10 },
    ...extra,
  });

  it("leaves an ordinary listing alone", () => {
    expect(fakeSignals(rolex({ currentBid: 7000 })).level).toBeNull();
    expect(fakeSignals({ title: "Seiko 5 SNK809", seller: { feedbackScore: 2 } }).level).toBeNull();
  });

  it("flags a too-cheap Buy It Now from a new seller as likely", () => {
    const result = fakeSignals(rolex({ seller: { username: "x", feedbackScore: 3, feedbackPercentage: 100 } }));
    expect(result.level).toBe("likely");
    expect(result.reasons[0]).toMatch(/under half/);
    expect(result.reasons.some((reason) => reason.includes("new seller"))).toBe(true);
  });

  it("flags keyword stuffing and hedged wording on any brand", () => {
    expect(fakeSignals({ title: "Rolex Submariner Daytona GMT style watch" }).level).toBe("likely");
    expect(fakeSignals({ title: "Seiko diver, can't verify if original" }).level).toBe("check");
  });

  it("counts a seller with several of the same model", () => {
    const items = [rolex({ itemId: "1", currentBid: 7000 }), rolex({ itemId: "2", currentBid: 7100 })];
    const groups = sellerGroups(items);
    expect(groups.bob).toEqual({ faked: 2, sameModel: 2 });
    expect(fakeSignals(items[0], { sellerGroups: groups }).level).toBe("check");
  });

  it("flags an auction still very cheap near the end", () => {
    const now = Date.now();
    const item = rolex({ listingType: "AUCTION", bidCount: 8, endTime: new Date(now + 3_600_000).toISOString(), currentBid: 500 });
    expect(fakeSignals(item, { now }).reasons.some((reason) => reason.includes("under 2 hours"))).toBe(true);
  });

  it("skips Authenticity Guarantee listings for brand checks", () => {
    expect(fakeSignals(rolex({ authenticityGuarantee: true, seller: { feedbackScore: 1 } })).level).toBeNull();
  });
});

describe("not for me and likely fakes in filters", () => {
  const item = { itemId: "1", title: "Seiko SKX007", seller: { username: "Amy" } };
  const fake = { itemId: "2", title: "Rolex", fakeCheck: { level: "likely", reasons: [] } };

  it("hides by item or by a relist with the same seller and title", () => {
    expect(isNotForMe({ ids: ["1"], keys: [] }, item)).toBe(true);
    expect(isNotForMe({ ids: [], keys: [listingKey(item)] }, { ...item, itemId: "9" })).toBe(true);
    expect(isNotForMe(null, item)).toBe(false);
  });

  it("hides them with a reason", () => {
    const { shown, hidden } = applyFilters([item, fake], { hideFakes: true, notForMe: { ids: ["1"], keys: [] } });
    expect(shown).toEqual([]);
    expect(hidden).toMatchObject({ notForMe: 1, likelyFake: 1 });
    expect(applyFilters([fake], { hideFakes: false }).shown).toHaveLength(1);
  });
});

describe("other sites", () => {
  it("links searches on sites with no API", () => {
    expect(elsewhereQuery({ title: "Vintage Mens Seiko 6309 Automatic Watch" })).toBe("Seiko 6309");
    const links = elsewhereLinks({ title: "Seiko 5 SNK809" });
    expect(links.map((link) => link.name)).toEqual(["Vinted", "Facebook Marketplace", "Gumtree", "Etsy", "UK auction houses"]);
    expect(links[0].url).toContain("search_text=");
  });

  it("reads Etsy listings and Reddit prices", () => {
    const item = fromEtsy({ listing_id: 5, title: "Seiko SKX007 &amp; strap", url: "u", price: { amount: 15000, divisor: 100, currency_code: "GBP" } }, { 5: "img" });
    expect(item).toMatchObject({ itemId: "etsy-5", title: "Seiko SKX007 & strap", currentBid: 150, image: "img", listingType: "BUY_IT_NOW", modelRef: "SKX007" });
    expect(postPrice("[WTS] Seiko SKX007 - $1,250 shipped")).toEqual({ price: 1250, currency: "USD" });
    expect(postPrice("Asking 300 GBP")).toEqual({ price: 300, currency: "GBP" });
    expect(postPrice("make an offer")).toEqual({ price: null, currency: null });
  });
});
