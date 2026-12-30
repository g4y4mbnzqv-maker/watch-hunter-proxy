import { getComparables } from "@/lib/ebay";
import { SiteError, brandFor, etsyConfigured, redditConfigured, searchEtsy, searchReddit } from "@/lib/otherSites";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Watches for sale on Etsy (priced against eBay asking prices) or on
// r/Watchexchange. Answers { configured: false } when the site's key isn't set.
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const site = searchParams.get("site");
  const query = (searchParams.get("q") || "").trim().slice(0, 80);
  if (!["etsy", "reddit"].includes(site)) return Response.json({ error: true, message: "Choose Etsy or Reddit" }, { status: 400 });
  if (!query) return Response.json({ error: true, message: "Enter a brand or model" }, { status: 400 });

  if (site === "etsy" && !etsyConfigured()) return Response.json({ configured: false, site });
  if (site === "reddit" && !redditConfigured()) return Response.json({ configured: false, site });

  try {
    if (site === "reddit") return Response.json({ configured: true, site, results: await searchReddit(query) });

    const listings = await searchEtsy(query);
    let limitReached = false;
    const comps = await getComparables(brandFor(query), listings, {
      onLimit: () => {
        limitReached = true;
      },
    });
    return Response.json({
      configured: true,
      site,
      limitReached,
      results: listings.map((item) => ({ ...item, comps: comps[item.itemId] ?? null })),
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: true, message: err.message }, { status: err instanceof SiteError ? err.status : 500 });
  }
}
