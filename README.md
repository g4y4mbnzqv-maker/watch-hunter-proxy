# Watch Hunter

Finds eBay UK watches you could resell at a profit. You set up hunts for the watches you're after, and the app searches them all, prices each listing and puts the best first.

## The app

Four tabs, along the bottom on a phone and along the top on a bigger screen:

- **Hunt** (`app/components/feed/`): your hunts run together into one feed, split into Deals, Worth checking, and Thin or a loss. Tap a card for the full details, bid limit, seller checks and fake checks.
- **Saved:** your watchlist, followed sellers and wanted list.
- **Sales:** the sales log.
- **Tools:** Overview (the old Home dashboard), Flip planner, Monthly report, Brand scan (single brand, Top deals, hidden gems and sellers in Europe), Price from a photo, Check a listing, Job lots, Seiko caseback lookup and the Price index.

### Hunts

A hunt (`lib/hunts.js`) is a saved eBay search: words to search for, an optional price range, auctions or Buy It Now or both, a condition, and an optional "alert me under" price. The price range and condition are sent to eBay as filters (`price:[min..max]`, `conditions:{USED}`), so the 50 listings eBay returns are in your range. Without them, a search for a brand comes back full of £5 straps and spares ending in minutes.

- Up to 12 hunts, synced between devices (`wh-hunts`).
- Anyone without hunts starts with one per wanted-list model and one per Top deals brand, each from £30.
- A hunt with "alert me under" is copied onto the wanted list, so the scheduled alert check looks for it.
- Every filter that's on shows as a chip above the feed, with ✕ to turn it off, and listings it hides can be shown with the reason.
- **Suggested hunts** (`lib/huntSuggest.js`) appear under Edit hunts: models you've sold at a profit, hunted around what you paid, and models in the price index with plenty of auction results, hunted under their usual close.
- **Badges** on each card: **New** for listings the last run didn't find (`wh-hunt-seen`, this browser only), **Ends 3:12am** for auctions ending between midnight and 7am UK time, and **Easy to miss** for one photo, a short title or a misspelt brand. Listings you've opened fade on later runs.
- **Best deal · 10 min:** opens the auction ending in the next 10 minutes with the biggest profit at its current bid (`bestEndingDeal` in `lib/hunts.js`). Hunts are run again first unless the last run is under 2 minutes old. Unsure estimates and listings hidden by your filters are left out. When nothing qualifies, it says when the next auction ends.
- **Watch for best deals:** runs your hunts every 4 minutes while the app is open, and alerts you (notification and vibration) when a profitable auction comes within 10 minutes of ending. Phones pause web apps in the background, so it works only with the app on screen.
- **Auction plan:** profitable auctions ending in the next 12 hours, with your limits. One tap downloads a calendar file with a reminder 5 minutes before each ends (`lib/ics.js`).
- **Relisted:** a watch back up from the same seller after not selling is badged, with a suggested offer on Buy It Now (`lib/relist.js`, history kept in this browser).
- **Same seller:** the listing panel says when a seller has more watches in your hunts, so you can ask to combine postage.
- **Seiko parts check:** a checklist for spotting frankenwatches, with the movement giveaway for the 7S26, 6309 and 4R36, and a warning when the title says it's modded (`lib/franken.js`).
- **Service costs:** a battery, service or crystal the listing says it needs comes off the profit and bid limit, priced in Settings (`lib/serviceCosts.js`).
- **Bid log (Tools):** note the most you bid from any auction. Once it ends, mark won or lost with the final price. It shows your win rate, how far out the estimates run, and after 5 results suggests an Expected sale price to match (`lib/bidLog.js`, synced).
- **Stock value today (Flip planner):** what your stock is worth at today's eBay prices against what you paid.
- **Deeper hunts:** a manual run reads up to 150 results per listing type, plus newly listed auctions, so the feed isn't the same first 50 every time. Best deal watch runs stay at 50 to save eBay calls.
- **Where to look (per hunt):** Watches category, other categories (watches misfiled under jewellery or clearance), collect nearby (local pickup within 5 to 50 miles of the postcode in Settings), or charity listings (`charityOnly`).
- **Not for me:** hides a listing from every hunt, including a relist by the same seller with the same title (`wh-not-for-me`, synced). Open it from Hidden to undo.
- **Fake score:** `lib/fakeScore.js` weighs hedged wording, keyword stuffing, sales talk, new or low-rated sellers, one seller with several of the same model, prices far under the market (auctions too, near the end) and "new" well under used prices. "Likely fake" listings can be hidden from Filters; each says why it was flagged.
- **Look elsewhere:** links that search Vinted, Facebook Marketplace, Gumtree, Etsy and UK auction houses for the same watch, with the most you can pay.
- **Etsy and Reddit (Tools):** UK Etsy shops priced against eBay, and r/Watchexchange posts. Each needs a free key in Vercel: `ETSY_API_KEY` (and `ETSY_SHARED_SECRET`), or `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET`.
- **Cards or Swipe:** the feed can be swiped through, right to save and left to skip.
- **Price history:** a listing's details show its model's last 90 days from the price index.
- **Scheduled hunts:** with deal alerts set up, the scheduled check (`lib/alerts.js`) searches your hunts in place of your Top deals brands: Buy It Now on every check, and auctions in their last 3 hours on full checks. A new hunt's first check only learns what's already listed. Anything found shows under "Found while you were away" on the Hunt tab.

### Flip planner and monthly report

- **Flip planner** (`lib/flipPlan.js`): each watch in stock with a price to list at (today's eBay asking price where it clears your target, else your target), the target, break-even, days held, and the day and time auctions have done best in the price index.
- **Monthly report** (`lib/report.js`): profit, sales, purchases, profit per hour logged, and every sale best first, with Share (the phone's share sheet, or copy).

### Fees

- UK private sellers have paid no eBay selling fee since October 2024, so the default is now 0%. Settings saved with the old 13% default move to 0% once (`lib/fees.js`). A figure you typed yourself stays. Business sellers should set about 13%.
- Buying from a UK private seller adds eBay's Buyer Protection fee, which the buyer pays: 10p, plus 7% of the price up to £20, 4% from £20 to £300 and 2% from £300 to £4,000. eBay reports each seller's account type, and the fee is counted in the profit and the bid limit for private sellers. Check eBay's help page if the bands change.

## Setup

1. Create a Production keyset at https://developer.ebay.com/my/keys.
2. Copy `.env.example` to `.env.local` and fill in `EBAY_CLIENT_ID` (App ID) and `EBAY_CLIENT_SECRET` (Cert ID). On Vercel, add the same two variables under Project Settings > Environment Variables.
3. Optional: set `APP_PASSCODE` to lock the app. Visitors then need the passcode before they can see anything or call the API, and a browser stays unlocked for 90 days. Changing the passcode signs everyone out. Leave it unset to keep the app open.
4. Optional, for the price index: in Vercel, open Storage, choose Create Database, pick Neon (free) and connect it to this project, which sets `DATABASE_URL`. Then add `CRON_SECRET` (any long random string) under Environment Variables and redeploy. Without a database the Prices tab shows these steps and nothing is recorded.
5. Install and run:

```bash
npm install
npm run dev
```

Run the tests with `npm test`.

## On your phone

- **iPhone:** open the site in Safari, tap Share, then "Add to Home Screen".
- **Android:** open it in Chrome, open the menu, then "Install app" or "Add to Home screen".

It then opens full screen from its own icon.

## Overview

The **Overview** tool (`app/components/Dashboard.js`, `lib/dashboard.js`) brings the main figures onto one screen, each linking to its tab:

- **Monthly goal:** set "Monthly profit goal" in Settings and Home shows this month's profit against it, what's left and the daily pace needed.
- **Recent alerts:** every alert the scheduled check sends is also kept for 7 days and listed on Home, so a missed or swiped-away notification isn't lost (`alert_inbox` table, `/api/alerts/inbox`).
- A setup checklist until it's all done: database, passcode, deal alerts on this device, the hourly alert check having run in the last 10 hours (which shows the GitHub secrets work), the daily price run in the last 30 hours, and a backup in the last 30 days. The scheduled jobs record each run in a `run_log` table (`lib/runLog.js`, `/api/status`).
- Profit this month and this tax year, stock in hand with how many watches need attention, and eBay calls used today.
- A bar chart of profit by month for the last six months. Hover or tab to a bar for its figures; screen readers get the same as a table.
- The next auctions ending on your watchlist with your bid limits, and how many models are on your wanted list.
- The last scan in brief, and the biggest asking-price moves from the price index.

## How it works

- `lib/ebay.js` gets an application token from eBay (client credentials, cached until it expires) and calls the Browse API for auctions on EBAY_GB, sorted by ending soonest. Only watches located in the UK are included, for both auctions and the Buy It Now prices used to estimate resale (`itemLocationCountry:GB`).
- "Show" picks auctions, Buy It Now listings or both (both by default). Buy It Now results are newest first, since underpriced ones rarely last, and profit is worked out at the listed price. Where the seller accepts offers and the price is too high, the card says the most to offer. Buy It Now listings have no countdown, sit in their own view, and stay out of "Ending in 6h" and ending-soon alerts. Searching both uses one extra search call per scan, plus resale lookups for any new models it finds.
- Every search is limited to eBay UK's Wristwatches category, so "Omega" doesn't bring up Vauxhall Omega parts and "Casio" doesn't bring up keyboards. The category ID is looked up through eBay's Taxonomy API (cached for a day) rather than hard-coded. As a backup, any listing eBay files under no watch category at all is dropped. Pocket watches sit in a different category and don't appear.
- Listings whose titles mention parts, repairs, straps, empty boxes and similar are dropped unless "Include parts and repairs" is ticked. That includes a strap on its own at the end of a title ("Calfskin Strap - Tan") and "dial and hands" sets, while watches "on a leather strap" or "with leather band" stay. Bracelets, links and clasps sold on their own are dropped too ("bracelet for SKX007", "end links", "deployant clasp", or a bracelet with a 16-24mm lug width), unless the title shows a whole watch comes with it ("on", "with", "automatic", "box" and so on).
- Replicas and lookalikes ("homage", "replica", "fake", "clone", "1:1", "Rolex style", "Submariner-inspired" and similar) are always dropped, from auctions and from the prices used for resale estimates.
- When a title has no reference, `lib/nicknames.js` looks for a well-known model name with its brand, such as "Seiko Turtle", "Casio Royal Oak", "Omega Moonwatch" or "Tudor Black Bay", and resale is estimated from other listings known by the same name alone. The card says when prices were matched by name. Values you type on these cards are saved for the model name. When a title has a reference but too few listings share it ("Orient Ray II FAA02004B9"), the estimate falls back to the model name. Broad families such as "Omega Seamaster" are only used when no more specific name matches. Movement numbers (ST-1901), series names (02SERIES), case sizes and one seller's PWS stock codes are not treated as references.
- `lib/models.js` pulls a model reference (SKX007, 6139-6002, CA0695-84E and so on) out of each title. For each reference, the app looks up current Buy It Now listings in the same condition as the auction (new or pre-owned) and takes the median asking price. If fewer than 3 listings match the condition, it falls back to listings in any condition, and the card says which it used. A reference needs at least 3 matching listings to get an estimate. These lookups are cached for an hour.
- Estimates match case details where the title gives them (`lib/caseDetails.js`): a 40mm watch is priced from listings within 2mm of 40mm, and solid gold or platinum only from the same metal (plated and gold-tone count as steel). If fewer than 3 listings match that closely, the model alone is used. The card says when size or metal was matched. This uses the same eBay searches, so it costs no extra calls.
- Once the price index has history for a model, the card shows which way its asking prices have moved over about 30 days.
- `lib/profit.js` turns that into a resale value, profit and the most you can bid. The defaults are a resale value of 85% of the median asking price, no selling fee (UK private sellers pay none), £5 postage to your buyer and a £30 target profit. You can change all of them under Settings.
- Each card also shows the profit if sold on Vinted instead, where UK sellers pay no fee and the buyer pays postage (the fee is adjustable in Settings in case that changes).
- On auctions with room under your limit, "Snipe with Gixen" shows the eBay item number and your "Bid up to" figure with copy buttons, and a link to Gixen to paste them in. Nothing is sent to Gixen from the app.
- `lib/wording.js` spots title phrases such as "untested", "sold as seen", "no returns", "needs a service" or "loses time", and the card shows a note to read the listing first.
- Each card shows the lowest and highest Buy It Now asking prices behind its estimate. Prices more than 2.5 times above or below the median are ignored before the median is taken, and the card says how many.
- **Auction results:** when the price index holds at least 4 auction results for the same model in the last 90 days (same condition where there are enough), the estimate uses their median as the resale value, in place of the Buy It Now asking median cut to your expected sale price. The card says "Sold for about £X in N recent auctions". Each result is the last bid seen in the auction's final hour, so final prices were often a little higher, which keeps estimates on the cautious side (`auctionResults` in `lib/priceIndex.js`).
- An estimate is marked rough when it rests on fewer than 4 listings, when the dearest listing costs more than 2.5 times the cheapest, when the title looks like a special or limited edition ("x Bamford", "limited edition", "1 of 500"), or when it says vintage, since current listings are mostly of newer watches. Ladies' watches are only ever compared with ladies' watches, and men's with men's. A rough estimate shows "Check value" in place of "Deal", hides the bid limit, stays out of the Deals view and the best profit figure, and asks you to check Chrono24 and set your own value. Your own values are never marked rough.
- The Condition buttons filter auctions to New, Excellent, Good, Fair or Not graded, and "Good or better only" sets the first three in one tap. `lib/condition.js` uses eBay's own grade where the seller gave one (for example "Pre-owned - Excellent"). Many watches are listed as plain "Pre-owned", which says nothing about quality, so for those it looks for title wording such as "mint" or "very good condition", and the card says the grade came from the title. Anything else counts as Not graded. The filter applies to brand scans and Top deals, not the watchlist.
- "Maximum spend" in Settings hides listings already costing more than your limit, including postage, in brand scans and Top deals. It also caps "Bid up to" everywhere, the watchlist included, so a suggested bid plus postage never goes over the limit, and the card says when the limit set the figure.
- Fake checks (`lib/fakes.js`):
  - Listings in eBay's Authenticity Guarantee programme get a badge, read from the `qualifiedPrograms` field eBay returns. "Authenticity Guarantee only" hides the rest.
  - Brands that are often faked (Rolex, Omega, Cartier, TAG Heuer, Breitling, Tudor and other luxury names) get a note listing the photos to ask for, unless eBay authenticates the listing.
  - A Buy It Now price under half the cheapest comparable listing is marked "Too cheap to trust": it shows "Check value" in place of "Deal", hides the price limit and explains why. Auctions are left out, because a low bid hours before the end is normal.
- `lib/seller.js` checks each seller's eBay feedback. Fewer than 50 ratings or under 98% positive gets a caution flag (both editable in Settings). Fewer than 10 ratings or under 95% positive is marked risky, and risky sellers are hidden unless you untick "Hide risky sellers".
- "Top deals" scans your Top deals brands, three at a time, and shows the combined deals with the highest profit first. It starts with the popular brands (Seiko, Citizen, Orient, Casio, Swatch, Tissot, Hamilton, Omega, Rolex). "Edit Top deals" opens a tray: drag brands into or out of it, then "Save and find deals" runs Top deals on the new list ("Close" keeps it without scanning); drag to reorder, tap a brand to add or remove it, or type one that isn't listed. Up to 15 brands; each adds roughly one scan's worth of eBay calls. A finger has to hold a brand for a moment before it drags, so swiping still scrolls, and dragging near the top or bottom of the screen scrolls the page. The list is saved in this browser, and the brand chips under the search box follow it. The daily price run still uses the popular brands. Each card is tagged with its brand. If a brand fails, the others still show with a note.
- **Hidden gems** (under the search box) runs eight searches for cheap watches whose titles name no brand, such as "old gents watch", up to £80 (`lib/gems.js`). There's no model to price them by, so they show without an estimate for you to judge from the photos. About 8 to 16 eBay calls, with no resale lookups.
- **Wanted list** (top of the Watchlist tab): models you're after and the most you'd pay, postage included, up to 15 (`lib/wanted.js`). "Search now" lists current UK listings at or under your price. With deal alerts on, the hourly check notifies you of new ones: Buy It Now at any time, auctions in their last 3 hours if the bid is still under. Each listing alerts once. About two eBay calls per model per check.
- The bookmark on each card saves the auction to your watchlist. Opening the watchlist refreshes saved auctions from eBay (one call per auction, at most once a minute unless you press "Refresh bids"). Auctions eBay no longer returns are marked as ended and can be cleared in one go.
- Saved auctions with 10 minutes or less left appear in a banner at the top of the page; in the last 2 minutes the row turns to "Bid now", and with alerts on you get a second, last-call notification. "Alert me 10 min before" on the watchlist also sends a notification for each one, once. Alerts only fire while the app is open, because there is no server sending them; a phone that has put the app to sleep won't get them. `public/sw.js` exists only so Android can show notifications and caches nothing.
- The meter in the header shows how many Browse API calls this app has used against eBay's limit, read from eBay's Developer Analytics API. It turns amber at 80% and red at 95%.
- If eBay refuses a call because the allowance is used up (HTTP 429), the page shows a banner with the reset time and pauses scans, Top deals and watchlist refreshes until then. Top deals stops scanning further brands once one is refused. Results already on screen, and saved auctions with their last bids, stay visible. If the reset time isn't known, the banner offers "Try again".
- "Swipe" (next to the sort menu) shows the current view one listing at a time. Swipe right, tap the bookmark button or press → to save it to your watchlist. Swipe left, tap ✕ or press ← to skip it. Undo (or Z) takes back the last swipe. Skipped listings stay out of the deck for 14 days, and still show in Cards. The app remembers which layout you used last.
- Tap a card's photo to open every photo in the listing full screen, with arrows, swiping, thumbnails and Esc to close.
- Each scan also searches for common misspellings of the brand ("Sieko", "Omgea", "Rollex" and so on, listed in `lib/overlooked.js`), as one extra eBay search per listing type. Fewer buyers find misspelt listings, so they often go cheap. eBay sometimes corrects the search, so only listings whose title really has a misspelling are added.
- Studio Underdog spells its name and models with a zero ("Studio Underd0g", "Watermel0n"), and many sellers copy it, so its searches look for both spellings, and its models (Watermelon, Desert Sky, Mint Choc Chip, Goofy Panda, Pink Lemonade, Avocado, Guacamole, Pepperoni, Hawaiian) are recognised either way for resale estimates (`searchQuery` in `lib/brands.js`).
- **Similar by photo** on a card searches eBay UK for listings that look like the card's main photo, through the Browse API's image search (which eBay marks experimental), and lists up to 8 with their prices and links. It's for judging a watch the title doesn't name, such as a Hidden gem: similar-looking isn't the same model, so the results never feed the estimate. One eBay call per tap; photos are only fetched from eBay's image server (`similarByPhoto` in `lib/ebay.js`, `/api/similar`).
- **Gender:** cards show Men's, Ladies' or Unisex when the title says so ("mens", "gents", "ladies", "women's", "unisex"); most titles don't. Filters, then "For", chooses Anyone, Men's (also titles that don't say) or Ladies' only. The choice syncs, and deal alerts follow it (`genderOf` and `fitsGender` in `lib/caseDetails.js`).
- **Movement:** cards show Automatic, Hand-wound, Quartz, Solar, Kinetic or Spring Drive when the title says so. Resale estimates never compare an automatic with a quartz (or solar or kinetic) version of the same model when both titles say what they are; automatic and hand-wound count as one. Filters, then "Movement", chooses any, automatic or hand-wound, or quartz, solar or kinetic, keeping titles that don't say. The choice syncs, and deal alerts follow it (`lib/movement.js`).
- **Sellers in Europe:** Filters, then "Sellers in", switches searches from the UK to eBay sellers in Germany, France and Ireland who post to the UK. Each card's price is the landed cost: price and postage, 20% import VAT, and a £12 courier fee over £135, so profit and the most to bid are worked out on what it costs delivered. Watches over £135 not made in the EU may also owe customs duty, which the card warns about rather than guessing a rate. Listings eBay still shows in euros are left out. European prices stay out of the price index, and Hidden gems and deal alerts still search the UK. Three countries cost three eBay calls per listing type (`lib/europe.js`, `searchEurope` in `lib/ebay.js`).
- **Seller notes:** "Trust" or "Avoid" under the seller on any card. Avoided sellers' listings are hidden ("from a seller you avoid") and never alerted on; trusted sellers are never hidden or held back from alerts as risky, whatever their feedback figures. Marks sync between devices and go into backups (`lib/sellerNotes.js`).
- **For you** (in the sort menu) ranks listings by how much they look like the watches you save and log as bought: brand counts most, then how close the price is to what you usually pay, then the same model. Purchases count twice. It needs 5 picks; until then it sorts by profit (`lib/forYou.js`).
- **Show hidden:** when filters hide listings (risky sellers, over your Maximum spend, other conditions, no Authenticity Guarantee), a link under the figures shows them as well, each labelled with why it's normally hidden.
- **Price a watch from a photo** (under the search box): a three-step wizard for a watch in front of you. Take a photo (shrunk in the browser to about 1,000 pixels before upload), tick the eBay UK look-alikes that are the same watch, and get the asking range and middle price, the likely sale at your expected sale price, and the most to pay to clear your target profit after fees and postage. Typing the brand and model adds a second guide from listings matched by name. Photo matching uses eBay's image search (`/api/similar/upload`, `lib/photoGuide.js`), one eBay call per photo.
- **I bought it:** the photo wizard's price guide asks what you paid and adds the watch to the sales log with the guide's asking median and likely sale, and "Check a watch from another site" has the same button. Car boot and Vinted buys get logged without retyping.
- **Seiko caseback lookup** (under the search box): type the caseback reference, such as 6309-7040, and the app names well-known models (Turtle, Captain Willard, Pogue, Bullhead, 62MAS, SKX007 and others), with a button for today's prices and links to eBay listings for sale and sold (`lib/seikoModels.js`). Type the serial too and it reads the year digit and month (1 to 9, then O, N and D), narrowing the decade from the calibre's approximate production years; a serial that fits none of them is flagged (`lib/seikoSerial.js`).
- **Job lots** (under the search box): searches eBay UK for bundles of watches, auctions and Buy It Now, and shows the price per watch when the title gives a count, the brands the title names, and "Spares or repairs" where it says so. When the title names a model the app can price, it says whether that one watch would cover the whole lot after fees and postage; those lots come first, then the cheapest per watch. Six eBay calls a search plus one per priced model (`lib/jobLots.js`, `/api/joblots`).
- **Prices with no signal:** every price check is saved in the browser by model. With no connection, "Check a watch from another site", the photo wizard's price by name and the caseback lookup answer from saved prices and say when they were saved. "Save prices now" (in Check a watch from another site) fetches prices for your stock, watchlist, wanted list and the 40 busiest models in the price index before you go out (`app/client/priceCheck.js`).
- **Check a watch from another site** (under the search box): type the title and the total you'd pay on Vinted, Facebook, Gumtree or anywhere else. The app values it against today's eBay asking prices with the same profit sums, too-cheap check and often-faked warning as a scan. Nothing is read from the other site.
- "Overlooked" shows listings fewer buyers may spot: a misspelt brand, an auction ending between midnight and 7am UK time, one photo or none, or a title under 30 characters. The card says which.
- "Check prices" links on each live card open eBay's sold listings, Chrono24 and Vinted searches for the model reference (or the main words of the title) in a new tab. Nothing is fetched from those sites; use what you find to set your own resale value.
- On any card you can type your own resale value. On a card with a model reference, the value is saved for that model and used for every listing of it from then on; without a reference, it applies to that listing only. Your values override the estimate. Your settings, resale values and watchlist are saved in your browser, and synced to your other devices when syncing is on (see below).
- When a brand scan finds nothing, the page says why: either eBay has no UK auctions for it (with a count of UK Buy It Now listings and a link to them, from one extra call), or eBay found auctions that the replica, parts or UK filters removed, with how many of each.
- Prices include the cheapest listed postage option. When eBay doesn't list a postage cost (collection only or calculated postage), the card shows "postage unknown" and postage counts as zero.

## Price index

The Prices tab tracks asking prices per model over time.

- Every scan saves a daily figure for each model it finds: the median, lowest and highest Buy It Now asking price and the number of listings, split by condition. Saving runs alongside the scan and gives up after 2.5 seconds, so it never slows a scan down.
- Auctions with bids and an hour or less left are saved as "closes" at their current bid. These are the nearest thing to sold prices the free Browse API gives, since eBay's sold-price data needs a licensed API.
- Once a day (`vercel.json`, 05:17 UTC) Vercel calls `/api/harvest`, which scans auctions for the popular brands and saves the same figures, so history builds even on days you don't scan. The route only runs with `Authorization: Bearer <CRON_SECRET>`, which Vercel sends itself. On the free Hobby plan Vercel only promises the run happens within the hour.
- The list shows each model's latest median, its change over 30 days and a 90-day sparkline, with sorting by rising, falling, listings, recent or name. Opening a model shows a chart of the asking range and closes over 30, 90 or 365 days, and a table of the figures.
- Only daily totals are stored. Listing titles, photos, sellers and links are never saved, and a close is stored against a one-way hash of the item ID so the same auction isn't counted twice. Rows older than about 13 months are deleted on each daily run. This is meant to stay within eBay's rules on keeping listing data, but it hasn't been checked by a lawyer, so read eBay's API License Agreement if you plan to rely on it.
- History starts from the day the database is connected. Nothing is backfilled.

## Sales log

The Sales tab records watches you buy and sell.

- **Add from an eBay link:** paste a listing's link (the eBay app's Share, then Copy link, gives an `ebay.io` address), a full eBay address or an item number. The app follows the link to the listing through eBay's own addresses only, then fills in the title, price with postage, photo and today's asking median through the Browse API (`/api/link`, `lib/ebayLink.js`). A listing that has ended, as bought ones often have, is added with its link for you to fill in. On Android, an installed app also appears in the share menu, so sharing a listing from the eBay app adds it straight to the log.
- **Extra costs:** each watch in the log takes any number of costs after buying, such as a service, battery, strap, crystal or parts. They come off its profit and count in break-even prices, stock cost, the review's spending and the CSV (`extraCosts` and `dealCost` in `lib/dealLog.js`).
- **Bought from and time spent:** each watch records where you bought it (filled in for eBay auctions, Buy It Now and eBay Europe) and, optionally, the hours it took. "Where your best buys come from" shows sales, profit, profit a watch, margin and profit an hour for each source. Both are in the CSV (`sourceReport` in `lib/dealLog.js`).
- On a watchlist card, "I bought this" adds the watch with its price, today's date and the median asking price the estimate came from. "Add a watch" adds one by hand.
- Add the sale price, date and where it sold. eBay fees default to the percentage in Settings and Vinted to none; type your own to override.
- The tab shows profit so far, sales, stock still unsold and the median days to sell.
- After 3 sales of watches that had an estimate, it shows what yours sold for as a share of the asking median (by brand too, once a brand has 3), and offers to use that as "Expected sale price". Brands with 3 or more sales can each get their own figure ("Use my figure for Seiko"), which estimates for that brand then use, and the card says so. This replaces the 85% guess with your own results.
- **Review** at the top of the tab: profit, sales, buys and spend over the last 7 and 30 days, the brands earning most and least per watch (2 or more sales each), and the models whose asking prices moved most in the price index.
- **Stock reminders:** a watch bought a week ago and not listed gets a nudge. Add "Listed on" and "Listed at" to an unsold watch, and if it hasn't sold after two weeks the app suggests 10% off, ending in 9, never below the price that gets your money back after eBay fees. "Price against today's eBay" checks current asking prices for those watches and suggests the median instead, says when a listing is already under the market, and warns when the price would miss your minimum profit. "Drop to £X" records the new price; change the eBay listing too. The Sunday summary mentions listings that need a look (`lib/stock.js`).
- **Photo checklist** on an unsold watch: the twelve shots buyers want to see, ticked off as you take them.
- **Stock value** values your unsold watches at today's asking prices (after your expected sale price) against what you paid, through `/api/comps` (`lib/priceCheck.js`), which shares the saved resale lookups.
- **Tax year** panel: sales, takings and profit for the current UK tax year (6 April to 5 April), takings against the £1,000 trading allowance, sales per site this calendar year against the reporting thresholds (30 sales or about £1,700), and a CSV of any tax year's sales (`lib/tax.js`). A guide, not tax advice.
- **Draft a listing** on an unsold watch writes a title (tidied, within eBay's 80 characters) and a description with the brand, model, reference and case size filled in and [brackets] for the rest, for eBay or Vinted, with copy buttons. "Check now" fetches today's asking prices for the model, which the suggested prices then use, and lists your own past sales of the same model. It suggests an eBay price at the asking median with offers on and the lowest offer to accept, and a Vinted price about 5% lower, since Vinted buyers pay a protection fee (`lib/listingDraft.js`). Nothing is posted anywhere.
- "Download CSV" saves a copy for backups and tax records.

## Deal alerts while the app is closed

Settings, then Deal alerts, signs a phone or computer up for push notifications. About once an hour from 7am to 11pm UK time, `/api/alerts/run` checks the newest Buy It Now listings for your Top deals brands, works out profit with your synced settings and resale values, and notifies you of each new deal: a confident "Deal" (not "Check value" or "Too cheap to trust"), within your Maximum spend, from a seller who isn't risky. Up to 5 alerts per run, with a summary for more. The first check of each brand only notes what's already listed, so you aren't sent old listings.

The check runs every 20 minutes from 7am to 11pm. The run near 23 minutes past the hour is the full check below; the other two only look at the newest Buy It Now listings for your Top deals brands (no misspelling searches, wanted list, price drops or summary), so an underpriced listing is seen within about 20 minutes. That's roughly 1,500 GitHub Actions minutes a month, inside the 2,000 free for a private repository, and a few hundred more eBay calls a day.

The same check also:
- **Price drops:** looks up the 20 most recently saved Buy It Now watches on your watchlist and notifies you when one is at least £5 or 5% cheaper (whichever is more) than when last checked, or than when you saved it. That's one eBay call per watch per run (`lib/digest.js`).
- **Sellers you follow:** tap Follow on a card's seller line, up to 10 sellers. Every check looks up each one's newest listings (one eBay call per seller) and alerts on watches they list after you followed them. The Watchlist tab lists them, with links to their listings and Unfollow (`lib/sellerNotes.js`, `sellerListings` in `lib/ebay.js`).
- **Bid reminders:** a saved auction ending within 30 minutes gets one alert with the most to bid for your target profit, from the resale estimate saved with it. Checks run every 20 minutes, so it arrives 10 to 30 minutes before the end, and none come during quiet hours. No eBay calls.
- **Sunday summary:** on the first check from 6pm on Sundays, sends the week in one notification: sales and profit, buys, stock still unsold, and the best deal the alert checks found that week.

Setup:
1. Alerts need the database and `APP_PASSCODE`, like syncing. The push keys are made automatically and kept in the database.
2. The schedule is a GitHub Actions workflow (`.github/workflows/deal-alerts.yml`), since Vercel's free plan only runs jobs once a day. In GitHub, open the repository's Settings, then Secrets and variables, then Actions, and add `APP_URL` (the app's address, such as `https://watch-hunter-proxy.vercel.app`) and `CRON_SECRET` (the same value as in Vercel). Until both are there, the workflow does nothing. GitHub can run scheduled jobs late, or skip some when busy.
3. On iPhone, add the app to the home screen first and turn alerts on from there (iOS 16.4 or later).

Each run costs about two eBay searches per brand, plus resale lookups for new listings only: a few hundred calls a day with nine brands.

## Backup

Settings, then Backup, downloads your watchlist, wanted list, sales log, settings, resale values and other saved choices as one JSON file (`app/client/backup.js`). "Restore from a backup" puts them back after asking, on this device and, with syncing on, on your other devices. Files that aren't Watch Hunter backups are turned away, and only the app's own data is read from them.

## Syncing between devices

With a database connected and `APP_PASSCODE` set, your watchlist, settings, resale values, sales log, Top deals brands, filters and skipped listings are saved to the database (`lib/userState.js`, `/api/state`) as well as the browser, so your phone and computer show the same. Each item is saved whole with the time it changed, and the newest change wins. The app catches up when it comes back into view. Data saved on two devices before syncing was switched on is combined for the watchlist, resale values, skipped listings and sales log; for settings and filters the first device to sync wins. Alerts and the cards or swipe layout stay per device. Without a passcode, syncing stays off so nobody else can read your data, and Settings says why.

## Code layout

- `lib/overlooked.js` holds the misspellings and the overlooked checks, and `lib/dealLog.js` the sales log sums.
- `lib/priceIndex.js` reads and writes the price history (Neon Postgres), and `lib/harvest.js` runs the daily collection.
- `lib/`: eBay calls and the rules behind every card (profit, models, nicknames, sellers, conditions, wording, images). No React.
- `app/client/`: browser-side hooks and helpers. `useScanner` runs brand scans and Top deals, `useWatchlist` keeps saved listings and alerts, `useUsage` tracks the eBay allowance, and `listings.js` holds sorting and filtering helpers.
- `app/components/`: the pieces of the page. `page.js` holds the shared state and wires them together.

Speed and eBay calls:

- Resale lookups (the comparable Buy It Now listings for each model) are saved in the database for 6 hours (`lib/compsStore.js`) and shared by every scan, alert check and the daily run. On Vercel each new server instance used to look every model up again; now a repeat Top deals scan costs about 18 eBay calls where it took about 290. Without a database the app falls back to remembering lookups in memory, as before.
- The service worker keeps the app's own files (`public/sw.js`), so the app opens straight away, and still opens with no signal. Pages are fetched fresh when there's a connection. eBay data and the API are never cached.
- Your last scan is kept in the browser for 12 hours and shown when you reopen the app, marked with its age.
- The Roboto font is served with the app (`next/font`) instead of from Google on every visit.
- Watchlist refreshes skip auctions that ended over 6 hours ago.

Results are drawn 24 cards at a time, with more added as you scroll. Cards are memoised, profit is worked out separately from the 30-second clock, and the search box keeps its own text, so typing doesn't redraw the results.

## API usage

Each scan makes 1 search call per listing type (2 for brands with known misspellings), plus 1 call for each new model found (up to about 50, usually far fewer), six at a time. Overlapping requests for the same token, category or model share one eBay call. Top deals runs one scan per popular brand, so it uses roughly nine times as many calls, less whatever the 6-hour resale cache already holds (shared through the database). The daily price harvest costs roughly one Top deals run (auctions only), so leave some allowance for it. Deal alerts add a few hundred calls a day. eBay's Browse API is free, with a default limit of 5,000 calls a day.

## Tests

`tests/` covers the profit maths, condition grading, model reference matching, seller ratings, the replica, junk and wording filters, the eBay comparables and usage logic against a fake eBay, and the price index against an in-memory Postgres (PGlite). They run with Vitest and don't call eBay.

## Known limits

- Resale estimates come from asking prices, which usually sit above what watches sell for. Adjust "Expected sale price" to suit, or use your own resale value when you know the market.
- Titles without a model reference get no estimate until you add a value yourself.
- The seller check uses the feedback score eBay returns in search results. That score includes feedback from buying as well as selling, and the Browse API doesn't give account age, so open the seller's profile before bidding on anything flagged.
- Profit is worked out at the current bid. "Bid up to" is the figure to act on, because bids rise towards the end of an auction.

## Tests

`npm test` runs the test suite (Vitest, with an in-memory Postgres for database code). `.github/workflows/test.yml` runs the tests and a production build on every pull request and every change to main, free on GitHub Actions.

## Best time to sell

The Prices tab shows which days and times of day auctions end with the best prices. Each recorded auction result (with its end time, from November 2026 on) is compared with the usual result for the same model, so dear models don't skew a day. Nothing shows until there are 30 such results, and a day or time needs 8 before it gets a figure (`lib/sellTiming.js`).

## Listing on eBay

From a watch in the Sales tab, **Draft a listing**, then **List it on eBay from here**, posts it to eBay as a Buy It Now listing through eBay's Sell APIs (`lib/ebaySell.js`, `/api/ebay/*`). You add your own photos (uploaded to eBay's picture service), check the drafted title and description (the [brackets] must be filled in first), and set the brand, model, reference, men's/women's, condition, price and offers. **Save on eBay** creates it without going live; **Put it live** publishes it and records the listing date, price and link on the watch.

Setup, once:
1. In the eBay developer portal, open **Application Keys**, then **User Tokens** next to your Production keyset, then **Get a Token from eBay via Your Application** and **Add eBay Redirect URL**. Set "Your auth accepted URL" to `https://<your app>/api/ebay/callback` and "Your auth declined URL" to `https://<your app>/`, add a privacy policy URL (your app's address will do), and save. Copy the **RuName** (eBay Redirect URL name) it shows.
2. In Vercel, add `EBAY_RUNAME` with that value, and redeploy.
3. On eBay, set up a postage, a payment and a returns policy (Account, then Business policies). The app uses the first of each.
4. In the app, open **List it on eBay from here**, tap **Connect eBay account** and sign in. The first time, give the postcode you post from.

The sign-in is kept as a refresh token in the database (`ebay_account` table), valid for about 18 months. Watches use eBay UK's Wristwatches category, which requires brand and department; condition is one of the seven eBay accepts for watches.
