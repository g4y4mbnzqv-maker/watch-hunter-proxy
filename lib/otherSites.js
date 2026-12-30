import { brandFromTitle } from "./brands";
import { extractModelRef } from "./models";
import { extractModelName } from "./nicknames";
import { isJunk, isReplica } from "./ebay";

// Watches from other sites with a free official API. Each needs a free key
// set in Vercel; without one the search says how to get it.

const ETSY_URL = "https://openapi.etsy.com/v3/application";
const REDDIT_TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
const REDDIT_URL = "https://oauth.reddit.com";
const USER_AGENT = "web:watch-hunter:v1 (personal use)";
const TIMEOUT_MS = 12_000;

export class SiteError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const withTimeout = () => AbortSignal.timeout(TIMEOUT_MS);

export const etsyConfigured = () => Boolean(process.env.ETSY_API_KEY);
export const redditConfigured = () => Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET);

// Etsy wants the keystring, and on newer apps "keystring:shared secret"
function etsyKey() {
  const key = process.env.ETSY_API_KEY;
  const secret = process.env.ETSY_SHARED_SECRET;
  return secret && !key.includes(":") ? `${key}:${secret}` : key;
}

// Fields the app's pricing reads, from an Etsy listing
export function fromEtsy(listing, images = {}) {
  const price = listing.price ? listing.price.amount / (listing.price.divisor || 100) : null;
  const title = decodeEntities(listing.title ?? "");
  const modelRef = extractModelRef(title);
  return {
    itemId: `etsy-${listing.listing_id}`,
    source: "etsy",
    title,
    url: listing.url,
    image: images[listing.listing_id] ?? null,
    images: images[listing.listing_id] ? [images[listing.listing_id]] : [],
    listingType: "BUY_IT_NOW",
    currency: listing.price?.currency_code ?? null,
    currentBid: price,
    // Etsy's listing search doesn't include postage
    postage: null,
    totalCost: price,
    modelRef,
    modelName: modelRef ? null : extractModelName(title),
    conditionGroup: "USED",
    listedAt: listing.creation_timestamp ? new Date(listing.creation_timestamp * 1000).toISOString() : null,
    seller: null,
  };
}

function decodeEntities(text) {
  return text.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

// Active listings from UK Etsy shops, newest first, priced in pounds
export async function searchEtsy(query, { limit = 50 } = {}) {
  if (!etsyConfigured()) throw new SiteError("Etsy isn't set up", 501);
  const headers = { "x-api-key": etsyKey() };
  const params = new URLSearchParams({
    keywords: `${query} watch`,
    limit: String(limit),
    sort_on: "created",
    sort_order: "desc",
    shop_location: "United Kingdom",
  });
  const res = await fetch(`${ETSY_URL}/listings/active?${params}`, { headers, cache: "no-store", signal: withTimeout() });
  if (!res.ok) throw new SiteError(res.status === 401 || res.status === 403 ? "Etsy refused the key. Check ETSY_API_KEY in Vercel." : `Etsy search failed (${res.status})`);
  const data = await res.json();
  const listings = (data.results ?? []).filter(
    (listing) => listing.price?.currency_code === "GBP" && !isReplica(listing.title ?? "") && !isJunk(listing.title ?? "")
  );

  // Photos come from a second call; the search works without them
  let images = {};
  if (listings.length) {
    try {
      const ids = listings.map((listing) => listing.listing_id).join(",");
      const batch = await fetch(`${ETSY_URL}/listings/batch?listing_ids=${ids}&includes=Images`, { headers, cache: "no-store", signal: withTimeout() });
      if (batch.ok) {
        const found = await batch.json();
        images = Object.fromEntries(
          (found.results ?? []).map((listing) => [listing.listing_id, listing.images?.[0]?.url_570xN ?? listing.images?.[0]?.url_fullxfull ?? null])
        );
      }
    } catch (err) {
      console.error("Etsy photos failed", err);
    }
  }
  return listings.map((listing) => fromEtsy(listing, images));
}

let redditToken = null;

async function redditAccess() {
  if (redditToken && redditToken.expiresAt > Date.now()) return redditToken.value;
  const auth = Buffer.from(`${process.env.REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(REDDIT_TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
    body: "grant_type=client_credentials",
    cache: "no-store",
    signal: withTimeout(),
  });
  if (!res.ok) throw new SiteError(res.status === 401 ? "Reddit refused the keys. Check REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET in Vercel." : `Reddit sign-in failed (${res.status})`);
  const data = await res.json();
  redditToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return redditToken.value;
}

// "[WTS] Seiko SKX007 - $250 shipped": the asking price and currency, or nulls
export function postPrice(text) {
  const match = String(text ?? "").match(/(£|\$|€)\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)|(\d{2,6})\s?(usd|gbp|eur)\b/i);
  if (!match) return { price: null, currency: null };
  const symbol = match[1] ?? { usd: "$", gbp: "£", eur: "€" }[match[4].toLowerCase()];
  const amount = Number((match[2] ?? match[3]).replace(/,/g, ""));
  return { price: amount || null, currency: { "£": "GBP", $: "USD", "€": "EUR" }[symbol] };
}

// Watches for sale on r/Watchexchange in the last month, newest first
export async function searchReddit(query, { limit = 40 } = {}) {
  if (!redditConfigured()) throw new SiteError("Reddit isn't set up", 501);
  const token = await redditAccess();
  const params = new URLSearchParams({ q: `${query} WTS`, restrict_sr: "1", sort: "new", t: "month", limit: String(limit) });
  const res = await fetch(`${REDDIT_URL}/r/Watchexchange/search?${params}`, {
    headers: { Authorization: `Bearer ${token}`, "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: withTimeout(),
  });
  if (!res.ok) throw new SiteError(`Reddit search failed (${res.status})`);
  const data = await res.json();
  return (data.data?.children ?? [])
    .map((child) => child.data)
    .filter((post) => /\[wts\]/i.test(post.title ?? "") && !post.over_18)
    .map((post) => {
      const { price, currency } = postPrice(`${post.title} ${post.selftext ?? ""}`.slice(0, 2000));
      return {
        id: post.id,
        source: "reddit",
        title: post.title.replace(/\[wts\]\s*/i, "").trim(),
        url: `https://www.reddit.com${post.permalink}`,
        price,
        currency,
        flair: post.link_flair_text ?? null,
        // Watchexchange marks a sold post with flair or by editing the title
        sold: /sold/i.test(post.link_flair_text ?? "") || /\bsold\b/i.test(post.title),
        postedAt: new Date(post.created_utc * 1000).toISOString(),
        mentionsUk: /\b(uk|united kingdom|england|scotland|wales|london)\b/i.test(`${post.title} ${post.selftext ?? ""}`),
      };
    })
    .filter((post) => !post.sold);
}

export const brandFor = (query) => brandFromTitle(query) ?? query.split(/\s+/)[0];
