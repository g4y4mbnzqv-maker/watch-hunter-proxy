import { EbayError, getComparables, searchJobLots } from "@/lib/ebay";
import { lotContents } from "@/lib/jobLots";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Job lots of watches on eBay UK, each with what its title says is inside
// and today's asking prices for the one model the app can name, if any
export async function GET() {
  try {
    const lots = (await searchJobLots()).map((item) => {
      const contents = lotContents(item.title);
      return { ...item, ...contents, brand: contents.brands[0] ?? "" };
    });

    // Prices for lots that name a model, looked up per brand like a scan
    let limitReached = false;
    const byBrand = {};
    for (const lot of lots) if (lot.brand && (lot.modelRef || lot.modelName)) (byBrand[lot.brand] ??= []).push(lot);
    const comps = {};
    for (const [brand, list] of Object.entries(byBrand)) {
      Object.assign(
        comps,
        await getComparables(brand, list, {
          onLimit: () => {
            limitReached = true;
          },
        })
      );
    }

    const results = lots.map((lot) => ({ ...lot, comps: comps[lot.itemId] ?? null }));
    return Response.json({ count: results.length, limitReached, results });
  } catch (err) {
    console.error(err);
    return Response.json(
      { error: true, message: err.message, limitReached: Boolean(err.limitReached) },
      { status: err instanceof EbayError ? err.status : 500 }
    );
  }
}
