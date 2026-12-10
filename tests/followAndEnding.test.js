import { PGlite } from "@electric-sql/pglite";
import webpush from "web-push";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setTestDatabase } from "@/lib/db";
import { addSubscription, endingNotification, endingSoon, runAlerts } from "@/lib/alerts";
import { DEFAULT_SETTINGS } from "@/lib/profit";
import { writeState } from "@/lib/userState";
import { MAX_FOLLOWED, followedSellers, isFollowed, sellerMark, withFollow, withSellerMark } from "@/lib/sellerNotes";

let pg;
beforeEach(() => {
  pg = new PGlite();
  setTestDatabase(async (text, params) => (await pg.query(text, params)).rows);
  process.env.EBAY_CLIENT_ID = "id";
  process.env.EBAY_CLIENT_SECRET = "secret";
});
afterEach(() => {
  setTestDatabase(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("following sellers", () => {
  it("follows alongside a mark, and keeps one when the other goes", () => {
    let notes = withFollow({}, "Watch_Shop", true, 5);
    expect(isFollowed(notes, { username: "watch_shop" })).toBe(true);
    notes = withSellerMark(notes, "watch_shop", "trust", 6);
    expect(sellerMark(notes, { username: "Watch_Shop" })).toBe("trust");
    notes = withSellerMark(notes, "watch_shop", null);
    expect(isFollowed(notes, { username: "watch_shop" })).toBe(true);
    expect(followedSellers(notes)).toEqual([{ key: "watch_shop", name: "Watch_Shop", followedAt: 5 }]);
    notes = withFollow(withSellerMark(notes, "watch_shop", "avoid"), "watch_shop", false);
    expect(isFollowed(notes, { username: "watch_shop" })).toBe(false);
    expect(sellerMark(notes, { username: "watch_shop" })).toBe("avoid");
    expect(withFollow(withFollow({}, "a", true), "a", false)).toEqual({});
    expect(MAX_FOLLOWED).toBe(10);
  });
});

const listing = (id, title, price) => ({
  itemId: id,
  title,
  price: { value: String(price) },
  buyingOptions: ["FIXED_PRICE"],
  itemLocation: { country: "GB" },
  itemWebUrl: `https://www.ebay.co.uk/itm/${id}`,
  seller: { username: "watch_shop", feedbackScore: 900, feedbackPercentage: "99.9" },
  shippingOptions: [{ shippingCost: { value: "0" } }],
});

describe("seller alerts", () => {
  it("learns a followed seller's listings, then alerts on new ones", async () => {
    await addSubscription({ endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } });
    await writeState("wh-top-brands", ["Nobrandatall"], 1000);
    await writeState("wh-seller-notes", withFollow({}, "Watch_Shop", true), 1000);
    const sent = vi.spyOn(webpush, "sendNotification").mockResolvedValue({ statusCode: 201 });
    let stock = [listing("1", "Seiko SKX007", 150)];
    const searches = [];
    vi.stubGlobal("fetch", async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("oauth2")) return Response.json({ access_token: "t", expires_in: 7200 });
      if (url.pathname.includes("taxonomy")) return new Response("no", { status: 404 });
      const filter = url.searchParams.get("filter") ?? "";
      searches.push(filter);
      if (filter.includes("sellers:{Watch_Shop}")) return Response.json({ total: stock.length, itemSummaries: stock });
      return Response.json({ total: 0, itemSummaries: [] });
    });
    const midday = new Date("2026-12-01T12:00:00Z");

    expect((await runAlerts({ now: midday })).followedSellers).toBe(0);
    expect(searches.some((filter) => filter.includes("sellers:{Watch_Shop}"))).toBe(true);

    stock = [listing("2", "Citizen Promaster", 90), ...stock];
    const second = await runAlerts({ now: midday, quick: true });
    expect(second.followedSellers).toBe(1);
    expect(JSON.parse(sent.mock.calls[0][1]).title).toBe("New from Watch_Shop: £90");
  });
});

describe("ending reminders", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  const auction = (id, minutes, extra = {}) => ({
    itemId: id,
    title: `Seiko SKX007 ${id}`,
    url: `https://www.ebay.co.uk/itm/${id}`,
    listingType: "AUCTION",
    endTime: new Date(now + minutes * 60_000).toISOString(),
    currentBid: 80,
    postage: 0,
    totalCost: 80,
    modelRef: "SKX007",
    comps: { median: 300, low: 290, high: 310, count: 5 },
    ...extra,
  });

  it("picks saved auctions ending in the next half hour", () => {
    const watchlist = {
      a: auction("a", 12),
      b: auction("b", 45),
      c: auction("c", -5),
      d: { ...auction("d", 10), listingType: "BUY_IT_NOW" },
      e: auction("e", 25, { ended: true }),
    };
    expect(endingSoon(watchlist, now).map((entry) => [entry.item.itemId, entry.minutes])).toEqual([["a", 12]]);
  });

  it("says the most to bid", () => {
    const choices = { settings: { ...DEFAULT_SETTINGS, maxBudget: 0 }, modelValues: {} };
    const note = endingNotification({ item: auction("a", 12), minutes: 12 }, choices);
    expect(note.title).toBe("Ends in 12 min: Seiko SKX007 a");
    expect(note.body).toMatch(/^Bid up to £\d+ to make your £\d+ target\. Last seen at £80\.$/);
    const none = endingNotification({ item: auction("a", 12, { comps: null }), minutes: 12 }, choices);
    expect(none.body).toMatch(/No resale estimate/);
  });

  it("reminds once per auction", async () => {
    await addSubscription({ endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } });
    await writeState("wh-top-brands", ["Nobrandatall"], 1000);
    await writeState("wh-watchlist", { a: auction("a", 15) }, 1000);
    const sent = vi.spyOn(webpush, "sendNotification").mockResolvedValue({ statusCode: 201 });
    vi.stubGlobal("fetch", async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("oauth2")) return Response.json({ access_token: "t", expires_in: 7200 });
      if (url.pathname.includes("taxonomy")) return new Response("no", { status: 404 });
      return Response.json({ total: 0, itemSummaries: [] });
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const at = new Date(now);
    expect((await runAlerts({ now: at, quick: true, startedAt: now })).endingReminders).toBe(1);
    expect(JSON.parse(sent.mock.calls[0][1]).title).toBe("Ends in 15 min: Seiko SKX007 a");
    expect((await runAlerts({ now: at, quick: true, startedAt: now })).endingReminders).toBe(0);
  });
});
