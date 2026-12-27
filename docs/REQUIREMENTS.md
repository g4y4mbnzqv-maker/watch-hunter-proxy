# Watch Hunter: requirements for the rebuild

Written December 2026, after "it's not showing any watches I'm interested in anymore".

## Why watches went missing

1. **Profit was understated.** Every estimate took off a 13% eBay selling fee. UK private sellers have paid no selling fee since October 2024, so a watch reselling for £200 showed £26 less profit than it should, and many real deals fell under the £30 minimum.
2. **A buying cost was missing.** The Buyer Protection fee you pay on private-seller purchases wasn't counted.
3. **Searches had no price range.** A scan took the 50 auctions ending soonest for a brand. For a big brand that's mostly cheap straps, spares and £10 quartz watches, so the watches worth having never made the first page.
4. **Filters were silent.** Region, gender, movement, condition and listing type were remembered between visits and hid listings with little sign.
5. **Alerts never ran.** The GitHub workflow has no `APP_URL` or `CRON_SECRET` secret, so every scheduled run stops at "Add the APP_URL and CRON_SECRET repository secrets".

## Requirements

| # | Requirement | Done in |
|---|---|---|
| R1 | Search for the watches you want, each with its own words, price range, listing type and condition | Hunts, `lib/hunts.js`, `/api/scan?min=&max=&condition=` |
| R2 | Run every hunt at once into one feed, best first | `app/components/feed/HuntFeed.js`, `rankFeed` |
| R3 | Profit uses today's eBay UK fees: none on selling as a private seller, Buyer Protection on buying from one | `lib/fees.js`, `lib/profit.js` |
| R4 | No hidden filtering: every active filter is visible and can be cleared in one tap | Filter chips, `activeFilters` |
| R5 | Phone-first layout: tabs in reach of a thumb, compact cards, details in a sheet | `AppHeader.js` `BottomNav`, `FeedCard.js`, `Sheet.js` |
| R6 | Keep every existing tool and all saved data | Tools tab; storage keys unchanged, `wh-hunts` added |
| R7 | Alerts follow your hunts | "Alert me under" writes to the wanted list the alert check reads |
| R8 | Free only: official eBay APIs, no scraping | Unchanged |

## Research notes

- Resellers check prices against what sold, not what's listed, and work out profit after fees and postage. The app already uses auction results from its price index where it has four or more, and asking prices otherwise.
- Advice from flipping guides: specialise in a few brands or models, and look for listings with weak titles, poor photos or bundles. The misspelling search, "Overlooked" reasons and Job lots cover these.
- eBay Browse API: `filter=price:[a..b],priceCurrency:GBP` and `conditions:{NEW|USED}` narrow a search. `seller.sellerAccountType` (BUSINESS or INDIVIDUAL) is returned on EBAY_GB.
- Not confirmed: whether the Browse API's price for a private-seller listing already includes Buyer Protection. The app assumes it doesn't, which errs on the side of a lower profit.

## Sources

- eBay UK Seller Centre, private seller fees: https://www.ebay.co.uk/sellercentre/selling/start-selling/fees?targetgroup=C2C
- eBay UK help, Buyer Protection fee: https://www.ebay.co.uk/help/buying/paying-items/buyer-protection-fee?id=5594
- eBay Browse API search: https://developer.ebay.com/api-docs/buy/browse/resources/item_summary/methods/search
- eBay Browse API Seller type: https://developer.ebay.com/api-docs/buy/browse/types/gct:Seller
