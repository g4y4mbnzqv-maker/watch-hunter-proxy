"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import AppHeader, { BottomNav } from "./components/AppHeader";
import HuntFeed from "./components/feed/HuntFeed";
import Tools, { ToolHeader } from "./components/Tools";
import { useHunts } from "./client/useHunts";
import { applyFilters, ALL_GRADES, isNotForMe } from "./client/filters";
import { cleanHunts, starterHunts, wantedWithHunts } from "@/lib/hunts";
import { withCurrentFees } from "@/lib/fees";
import SearchPanel from "./components/SearchPanel";
import Results from "./components/Results";
import { LoadingPanel } from "./components/Placeholders";

// Tabs and panels you may never open load their code when first shown, so
// the app is ready sooner on a phone
const lazy = (load) => dynamic(load, { loading: () => <LoadingPanel /> });
const ListingCheck = lazy(() => import("./components/ListingCheck"));
const PhotoPricer = lazy(() => import("./components/PhotoPricer"));
const SerialDecoder = lazy(() => import("./components/SerialDecoder"));
const FlipPlanner = lazy(() => import("./components/FlipPlanner"));
const MonthlyReport = lazy(() => import("./components/MonthlyReport"));
const BidLog = lazy(() => import("./components/BidLog"));
const OtherSites = lazy(() => import("./components/OtherSites"));
const JobLots = lazy(() => import("./components/JobLots"));
const Watchlist = lazy(() => import("./components/Watchlist"));
const PriceIndex = lazy(() => import("./components/PriceIndex"));
const DealLog = lazy(() => import("./components/DealLog"));
const Dashboard = lazy(() => import("./components/Dashboard"));
const SettingsPanel = lazy(() => import("./components/SettingsPanel"));
import EndingSoon from "./components/EndingSoon";
import LimitBanner from "./components/LimitBanner";
import ScanExplainer from "./components/ScanExplainer";
import { LISTING_TYPES } from "./components/ListingTypeFilter";
import { Hero, Intro, LoadingGrid, Notice } from "./components/Placeholders";
import { useNow, useStoredState } from "./client/hooks";
import { BidsContext } from "./client/bids";
import { updateLastBids } from "@/lib/bidLog";
import { listingKey } from "@/lib/relist";
import { analyseAll, isLive } from "./client/listings";
import { useScanner } from "./client/useScanner";
import { useUsage } from "./client/useUsage";
import { useWatchlist } from "./client/useWatchlist";
import { useDeals } from "./client/useDeals";
import { useTrends } from "./client/useTrends";
import { trendFor } from "@/lib/indexKey";
import { GEM_QUERIES } from "@/lib/gems";
import { HIDDEN_GEMS } from "./client/useScanner";
import { cleanTopBrands } from "./client/topBrands";
import { POPULAR } from "@/lib/brands";
import { formatGbp } from "./components/format";
import { MAX_FOLLOWED, followedSellers, withFollow, withSellerMark } from "@/lib/sellerNotes";
import { buildTaste } from "@/lib/forYou";
import { SellerNotesContext } from "./client/sellerNotes";
import { DEFAULT_SETTINGS } from "@/lib/profit";
import { modelKey } from "@/lib/models";

const ALL_LISTING_TYPES = LISTING_TYPES.map((option) => option.key);

// Opening the watchlist refreshes it if the last refresh is older than this
const WATCHLIST_STALE_MS = 60_000;

export default function Home() {
  const now = useNow(30_000);
  const [mode, setMode] = useState("hunt");
  // The tool open under Tools, or null for the list of tools
  const [tool, setTool] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [view, setView] = useState("deals");
  const [sort, setSort] = useState("ending");
  // Cards or the swipe deck, remembered in this browser
  const [layout, setLayout] = useStoredState("wh-layout", "cards");
  // Counts scans, so the card grid starts from its first page on each one
  const [scanId, setScanId] = useState(0);

  const [storedSettings, setSettings] = useStoredState("wh-settings", DEFAULT_SETTINGS, { sync: true });
  // Old settings with eBay's 13% default move to the 0% private sellers pay
  const settings = useMemo(() => withCurrentFees(storedSettings, DEFAULT_SETTINGS), [storedSettings]);
  // Resale values typed for one listing, by item ID
  const [overrides, setOverrides] = useStoredState("wh-resale-overrides", {}, { sync: true });
  // Resale values typed for a model, by base reference or model name
  const [modelValues, setModelValues] = useStoredState("wh-model-values", {}, { sync: true });
  const [includeJunk, setIncludeJunk] = useState(false);
  const [hideRisky, setHideRisky] = useStoredState("wh-hide-risky", true, { sync: true });
  const [hideFakes, setHideFakes] = useStoredState("wh-hide-fakes", true, { sync: true });
  // Listings you said aren't for you, by item and by seller and title
  const [notForMe, setNotForMe] = useStoredState("wh-not-for-me", { ids: [], keys: [] }, { sync: true });
  // Only listings eBay authenticates itself
  const [guaranteedOnly, setGuaranteedOnly] = useStoredState("wh-guaranteed-only", false, { sync: true });
  // All watches, men's (and titles that don't say) or ladies' only
  const [gender, setGender] = useStoredState("wh-gender", "all", { sync: true });
  // Automatic, quartz or either
  const [movement, setMovement] = useStoredState("wh-movement", "all", { sync: true });
  // Search UK sellers, or sellers in Germany, France and Ireland
  const [region, setRegion] = useStoredState("wh-region", "uk");
  // Sellers you trust or avoid, shared with every card
  const [sellerNotes, setSellerNotes] = useStoredState("wh-seller-notes", {}, { sync: true });
  const sellerNotesValue = useMemo(
    () => ({
      notes: sellerNotes,
      setMark: (username, mark) => setSellerNotes((current) => withSellerMark(current, username, mark)),
      setFollow: (username, follow) =>
        setSellerNotes((current) =>
          // A cap, since each followed seller costs an eBay call per alert check
          follow && followedSellers(current).length >= MAX_FOLLOWED ? current : withFollow(current, username, follow)
        ),
      followLimit: followedSellers(sellerNotes).length >= MAX_FOLLOWED,
    }),
    [sellerNotes, setSellerNotes]
  );
  // Condition grades to show; every grade by default
  const [grades, setGrades] = useStoredState("wh-grades", ALL_GRADES, { sync: true });
  // Auctions, Buy It Now or both; both by default
  const [listingTypes, setListingTypes] = useStoredState("wh-types", ALL_LISTING_TYPES, { sync: true });
  // Brands Top deals scans, popular ones to start with
  // Models you're after and the most you'd pay
  const [wanted, setWanted] = useStoredState("wh-wanted", [], { sync: true });
  const [storedTopBrands, setTopBrands] = useStoredState("wh-top-brands", POPULAR, { sync: true });
  const topBrands = useMemo(() => cleanTopBrands(storedTopBrands), [storedTopBrands]);

  const usage = useUsage(now);
  const { trends, models: indexModels, refreshTrends } = useTrends();
  const dealBook = useDeals();
  // The deal to open when the sales log is shown, after "I bought this"
  const [openDealId, setOpenDealId] = useState(null);
  const { logPurchase } = dealBook;
  const onLogPurchase = useCallback(
    (item) => {
      setOpenDealId(logPurchase(item));
      setMode("deals");
      setTool(null);
      window.scrollTo({ top: 0 });
    },
    [logPurchase]
  );

  // A link shared to the app from the eBay app (Android's share menu) opens
  // the sales log and adds the watch
  const [sharedLink, setSharedLink] = useState(null);
  // Back from signing in to eBay: say how it went, in the sales log
  const [ebayNotice, setEbayNotice] = useState(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ebay = params.get("ebay");
    if (ebay) {
      window.history.replaceState(null, "", window.location.pathname);
      setEbayNotice(
        ebay === "connected"
          ? "Your eBay account is connected. Open a watch, then Draft a listing, to list it on eBay."
          : "Connecting to eBay didn't work. Check the setup in the README's Listing on eBay section, then try again."
      );
      setMode("deals");
      return;
    }
    const shared = [params.get("url"), params.get("text"), params.get("title")].filter(Boolean).join(" ");
    if (!shared) return;
    window.history.replaceState(null, "", window.location.pathname);
    setSharedLink(shared);
    setMode("deals");
  }, []);

  useEffect(() => {
    // Phones need a service worker to show notifications
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const resaleOverride = useCallback(
    (item) => {
      if (overrides[item.itemId] !== undefined) {
        return { value: overrides[item.itemId], source: "listing" };
      }
      const key = modelKey(item);
      const model = key && modelValues[key];
      if (model !== undefined && model !== null && model !== "") {
        return { value: model, source: "model" };
      }
      return undefined;
    },
    [overrides, modelValues]
  );

  // A value typed on a card with a model reference or name applies to every
  // listing of that model; otherwise it applies to that listing only
  const setResale = useCallback(
    (item, value) => {
      const update = (key) => (current) => {
        const next = { ...current };
        if (value === undefined) delete next[key];
        else next[key] = value;
        return next;
      };

      const key = modelKey(item);
      if (key) {
        setModelValues(update(key));
        // Drop any older value for this listing so the model value shows
        setOverrides((current) => {
          const next = { ...current };
          delete next[item.itemId];
          return next;
        });
      } else {
        setOverrides(update(item.itemId));
      }
    },
    [setModelValues, setOverrides]
  );

  const scanner = useScanner({
    listingTypes,
    includeJunk,
    region,
    onLimitHit: usage.markLimitHit,
    onScanned: ({ topDeals, gems }) => {
      setScanId((id) => id + 1);
      if (topDeals) {
        setView("deals");
        setSort("profit");
      }
      // Gems have no resale estimate, so none would show under Deals
      if (gems) {
        setView("all");
        setSort("ending");
      }
      usage.refreshUsage();
      // The scan just added today's prices to the index
      refreshTrends();
    },
  });

  // The welcome heading and how-it-works cards are for your first visits
  // only; once you've scanned, Find opens straight on the search box
  // Starts as "scanned" so returning users never see it flash up; a first
  // visit shows it once storage has been read
  const [hasScanned, setHasScanned] = useState(true);
  useEffect(() => {
    try {
      if (window.localStorage.getItem("wh-has-scanned") !== "true") setHasScanned(false);
    } catch {
      // Storage blocked: treat as a first visit
      setHasScanned(false);
    }
  }, []);
  useEffect(() => {
    if (!scanner.scannedBrand || hasScanned) return;
    setHasScanned(true);
    try {
      window.localStorage.setItem("wh-has-scanned", "true");
    } catch {
      // Storage blocked: it shows again next visit
    }
  }, [scanner.scannedBrand, hasScanned]);


  const watch = useWatchlist({
    settings,
    resaleOverride,
    now,
    onLimitHit: usage.markLimitHit,
    onRefreshed: usage.refreshUsage,
  });

  useEffect(() => {
    if (mode !== "watchlist" || watch.refreshing || usage.limitPaused) return;
    if (watch.refreshedAt && Date.now() - watch.refreshedAt < WATCHLIST_STALE_MS) return;
    watch.refresh();
    // Only re-run when the watchlist is opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Profit and checks don't depend on the time, so the 30-second tick only
  // re-filters for listings that have ended
  const analysed = useMemo(
    () => withTrends(analyseAll(scanner.results, settings, resaleOverride), trends),
    [scanner.results, settings, resaleOverride, trends]
  );
  const live = useMemo(() => analysed.filter((item) => isLive(item, now)), [analysed, now]);

  const filters = useMemo(
    () => ({ sellerNotes, hideRisky, hideFakes, notForMe, maxBudget: settings.maxBudget, grades, guaranteedOnly, gender, movement }),
    [sellerNotes, hideRisky, hideFakes, notForMe, settings.maxBudget, grades, guaranteedOnly, gender, movement]
  );
  const { shown, hidden, hiddenItems } = useMemo(() => applyFilters(live, filters), [live, filters]);

  // Hunts: saved searches with a price range, run together into the feed.
  // Anyone without any starts from their wanted list and brands.
  const [storedHunts, setStoredHunts] = useStoredState("wh-hunts", null, { sync: true });
  const hunts = useMemo(
    () => (Array.isArray(storedHunts) ? cleanHunts(storedHunts) : starterHunts({ wanted, topBrands })),
    [storedHunts, wanted, topBrands]
  );
  const setHunts = useCallback(
    (next) => {
      const clean = cleanHunts(next);
      setStoredHunts(clean);
      // A hunt's "alert me under" goes on the wanted list the alert check reads
      setWanted((current) => wantedWithHunts(current, clean));
    },
    [setStoredHunts, setWanted]
  );
  const huntRunner = useHunts({
    postcode: settings.postcode,
    onLimitHit: usage.markLimitHit,
    onRan: () => {
      usage.refreshUsage();
      refreshTrends();
    },
  });
  const huntLive = useMemo(
    () => withTrends(analyseAll(huntRunner.results, settings, resaleOverride), trends).filter((item) => isLive(item, now)),
    [huntRunner.results, settings, resaleOverride, trends, now]
  );
  const huntFiltered = useMemo(() => applyFilters(huntLive, filters), [huntLive, filters]);

  // Your bid log, shared with every listing panel
  const [bids, setBids] = useStoredState("wh-bids", {}, { sync: true });
  const bidsValue = useMemo(() => ({ bids, setBids }), [bids, setBids]);
  // Keep the last bid seen on auctions you bid on, as a guide to the final price
  useEffect(() => {
    const seen = [...huntRunner.results, ...scanner.results];
    const next = updateLastBids(bids, seen);
    if (next !== bids) setBids(next);
  }, [huntRunner.results, scanner.results, bids, setBids]);
  // Hides a listing, and any relist of it, from every hunt; again to undo
  const MAX_NOT_FOR_ME = 2000;
  const toggleNotForMe = useCallback(
    (item) =>
      setNotForMe((current) => {
        const ids = current?.ids ?? [];
        const keys = current?.keys ?? [];
        const key = listingKey(item);
        if (isNotForMe(current, item)) {
          return { ids: ids.filter((id) => id !== item.itemId), keys: keys.filter((entry) => entry !== key) };
        }
        return { ids: [...ids, item.itemId].slice(-MAX_NOT_FOR_ME), keys: key ? [...keys, key].slice(-MAX_NOT_FOR_ME) : keys };
      }),
    [setNotForMe]
  );
  const FILTER_SETTERS = {
    gender: [setGender, "all"],
    movement: [setMovement, "all"],
    grades: [setGrades, ALL_GRADES],
    guaranteedOnly: [setGuaranteedOnly, false],
    hideRisky: [setHideRisky, false],
    hideFakes: [setHideFakes, false],
  };
  const onFilterChange = (key, value) => {
    if (key === "maxBudget") {
      setSettings({ ...settings, maxBudget: 0 });
      return;
    }
    const [set, fallback] = FILTER_SETTERS[key] ?? [];
    set?.(value ?? fallback);
  };
  const clearFilters = () => {
    setGender("all");
    setMovement("all");
    setGrades(ALL_GRADES);
    setGuaranteedOnly(false);
  };
  const go = (target) => {
    if (target === "settings") setShowSettings(true);
    else if (target === "scan" || target === "index") {
      setMode("tools");
      setTool(target);
    } else {
      setMode(target);
      setTool(null);
    }
    window.scrollTo({ top: 0 });
  };

  const { watchlist } = watch;
  // Models worth having prices for with no signal: your stock, saves,
  // wanted list and the busiest models in the price index
  const offlineTitles = useMemo(() => {
    const stock = dealBook.deals.filter((deal) => !deal.soldFor && deal.soldFor !== 0).map((deal) => deal.title);
    const saved = Object.values(watchlist).map((item) => item?.title);
    const wantedTitles = wanted.map((want) => want.query);
    const busiest = [...(indexModels ?? [])]
      .sort((a, b) => b.listings - a.listings)
      .slice(0, 40)
      .map((model) =>
        model.brand && !model.label.toLowerCase().startsWith(model.brand.toLowerCase()) ? `${model.brand} ${model.label}` : model.label
      );
    return [...stock, ...saved, ...wantedTitles, ...busiest].filter(Boolean).slice(0, 80);
  }, [dealBook.deals, watchlist, wanted, indexModels]);
  // What you go for, from your saves and buys, for the "For you" sort
  const taste = useMemo(() => buildTaste({ watchlist, deals: dealBook.deals }), [watchlist, dealBook.deals]);
  const watchItems = useMemo(() => withTrends(watch.items, trends), [watch.items, trends]);
  const isSaved = useCallback((itemId) => Boolean(watchlist[itemId]), [watchlist]);

  const hasResults = !(scanner.results.length === 0 && scanner.scanStats);

  // The last scan in brief, for the dashboard
  const lastScan = useMemo(() => {
    const priced = shown.filter((item) => item.profit !== null && item.status !== "check");
    return {
      brand: scanner.scannedBrand,
      when: scanner.restoredAt ? timeAgo(scanner.restoredAt, now) : scanner.scannedBrand ? "this visit" : null,
      count: shown.length,
      deals: shown.filter((item) => item.status === "deal").length,
      best: priced.length ? Math.max(...priced.map((item) => item.profit)) : null,
    };
  }, [shown, scanner.scannedBrand, scanner.restoredAt, now]);

  return (
    <SellerNotesContext.Provider value={sellerNotesValue}>
    <BidsContext.Provider value={bidsValue}>
    <main className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 sm:pb-16">
      {/* Soft glow behind the top of the page */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_70%_55%_at_50%_-15%,rgba(190,242,100,0.10),transparent)]" />

      <AppHeader
        mode={mode}
        onModeChange={go}
        watchCount={watch.items.length}
        usage={usage.usage}
        showSettings={showSettings}
        onToggleSettings={() => setShowSettings((open) => !open)}
      />

      {usage.limitPaused && <LimitBanner resetAt={usage.resetAt} onRetry={usage.clearLimit} />}

      <EndingSoon items={watch.endingSoon} now={now} />

      {showSettings && (
        <div className="mb-6">
          <SettingsPanel settings={settings} onChange={setSettings} />
        </div>
      )}

      {mode === "hunt" && (
        <HuntFeed
          hunts={hunts}
          onHuntsChange={setHunts}
          runner={huntRunner}
          shown={huntFiltered.shown}
          hiddenItems={huntFiltered.hiddenItems}
          filters={filters}
          onFilterChange={onFilterChange}
          onClearFilters={clearFilters}
          now={now}
          paused={usage.limitPaused}
          isSaved={isSaved}
          onToggleSave={watch.toggleSave}
          onSetResale={setResale}
          onNotForMe={toggleNotForMe}
          isNotForMe={(item) => isNotForMe(notForMe, item)}
          onLogPurchase={onLogPurchase}
          deals={dealBook.deals}
          models={indexModels}
          settings={settings}
        />
      )}

      {mode === "tools" && !tool && <Tools onOpen={setTool} />}
      {mode === "tools" && tool && <ToolHeader tool={tool} onBack={() => setTool(null)} />}

      {mode === "tools" && tool === "overview" && (
        <Dashboard
          deals={dealBook.deals}
          settings={settings}
          watchItems={watchItems}
          wanted={wanted}
          usage={usage.usage}
          models={indexModels}
          scan={lastScan}
          now={now}
          onNavigate={go}
        />
      )}

      {mode === "watchlist" && (
        <Watchlist
          watch={watch}
          items={watchItems}
          now={now}
          paused={usage.limitPaused}
          onSetResale={setResale}
          onFindDeals={() => go("hunt")}
          onLogPurchase={onLogPurchase}
          wanted={wanted}
          onWantedChange={setWanted}
        />
      )}

      {mode === "deals" && ebayNotice && <Notice tone={ebayNotice.startsWith("Your") ? "amber" : "rose"}>{ebayNotice}</Notice>}

      {mode === "deals" && (
        <DealLog
          dealBook={dealBook}
          settings={settings}
          onSettingsChange={setSettings}
          openId={openDealId}
          models={indexModels}
          sharedLink={sharedLink}
          onSharedLinkUsed={() => setSharedLink(null)}
          onFindDeals={() => go("hunt")}
        />
      )}

      {mode === "tools" && tool === "index" && <PriceIndex />}
      {mode === "tools" && tool === "photo" && <PhotoPricer settings={settings} onBought={onLogPurchase} />}
      {mode === "tools" && tool === "joblots" && <JobLots settings={settings} onBought={onLogPurchase} onLimitHit={usage.markLimitHit} />}
      {mode === "tools" && tool === "check" && <ListingCheck settings={settings} onBought={onLogPurchase} offlineTitles={offlineTitles} />}
      {mode === "tools" && tool === "seiko" && <SerialDecoder />}
      {mode === "tools" && tool === "planner" && <FlipPlanner deals={dealBook.deals} settings={settings} onOpenSales={() => go("deals")} />}
      {mode === "tools" && tool === "report" && <MonthlyReport deals={dealBook.deals} settings={settings} />}
      {mode === "tools" && tool === "elsewhere" && <OtherSites settings={settings} />}
      {mode === "tools" && tool === "bids" && (
        <BidLog settings={settings} onApplyPercent={(resalePercent) => setSettings({ ...settings, resalePercent })} />
      )}

      {mode === "tools" && tool === "scan" && (
        <>
          {!hasScanned && !scanner.scannedBrand && !scanner.loading && <Hero />}

          <SearchPanel
            scannedBrand={scanner.scannedBrand}
            loading={scanner.loading}
            paused={usage.limitPaused}
            topProgress={scanner.topProgress}
            onScan={scanner.scan}
            onTopDeals={() => scanner.scanTopDeals(topBrands)}
            onHiddenGems={() => scanner.scanTopDeals(GEM_QUERIES, { gems: true })}
            topBrands={topBrands}
            onTopBrandsChange={setTopBrands}
            includeJunk={includeJunk}
            onIncludeJunkChange={setIncludeJunk}
            hideRisky={hideRisky}
            onHideRiskyChange={setHideRisky}
            guaranteedOnly={guaranteedOnly}
            onGuaranteedOnlyChange={setGuaranteedOnly}
            gender={gender}
            onGenderChange={setGender}
            movement={movement}
            onMovementChange={setMovement}
            region={region}
            onRegionChange={setRegion}
            listingTypes={listingTypes}
            onListingTypesChange={setListingTypes}
            grades={grades}
            onGradesChange={setGrades}
          />


          {scanner.error && <Notice tone="rose">{scanner.error}</Notice>}

          {scanner.scannedBrand === HIDDEN_GEMS && !scanner.loading && (
            <p className="mb-4 rounded-2xl bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-100 ring-1 ring-amber-400/20">
              Hidden gems have no brand in the title, so there's no resale estimate. Open the photos and look for a name
              on the dial, caseback or crown. If you spot one, search that brand and model to price it, and use the fake
              checks before bidding.
            </p>
          )}

          {scanner.restoredAt && !scanner.loading && (
            <p className="mb-4 text-xs text-zinc-400">
              Showing your last scan from {timeAgo(scanner.restoredAt, now)}. Bids and listings may have changed, so
              scan again for the latest.
            </p>
          )}

          {scanner.loading && scanner.topProgress && (
            <p className="mb-4 text-sm text-zinc-400">
              {scanner.topProgress.gems
                ? `Running ${scanner.topProgress.total} searches for watches with vague titles.`
                : `Checking ${topBrands.length} ${topBrands.length === 1 ? "brand" : "brands"} for the best deals.`}{" "}
              This takes a little longer than a single brand.
            </p>
          )}

          {scanner.loading && <LoadingGrid />}

          {!scanner.loading && scanner.topFailures.length > 0 && (
            <Notice>
              Couldn't scan {scanner.topFailures.join(", ")}. The deals below are from the other
              brands.
            </Notice>
          )}

          {!scanner.loading && scanner.scannedBrand && !scanner.error && !hasResults && (
            <ScanExplainer
              brand={scanner.scannedBrand}
              stats={scanner.scanStats}
              includeJunk={includeJunk}
              includesBuyItNow={listingTypes.includes("BUY_IT_NOW")}
            />
          )}

          {!scanner.loading && scanner.scannedBrand && !scanner.error && hasResults && (
            <Results
              scanId={scanId}
              shown={shown}
              hidden={hidden}
              hiddenItems={hiddenItems}
              taste={taste}
              minProfit={settings.minProfit}
              maxBudget={settings.maxBudget}
              view={view}
              onViewChange={setView}
              sort={sort}
              onSortChange={setSort}
              layout={layout}
              onLayoutChange={setLayout}
              now={now}
              isSaved={isSaved}
              onToggleSave={watch.toggleSave}
              onSetResale={setResale}
            />
          )}

          {!hasScanned && !scanner.loading && !scanner.scannedBrand && !scanner.error && <Intro />}
        </>
      )}
    </main>
    <BottomNav mode={mode} onModeChange={go} watchCount={watch.items.length} />
    </BidsContext.Provider>
    </SellerNotesContext.Provider>
  );
}

// Adds each listing's 30-day model price change from the price index
function withTrends(items, trends) {
  if (!Object.keys(trends).length) return items;
  return items.map((item) => {
    const trend = trendFor(item, trends);
    return trend ? { ...item, trend } : item;
  });
}

// "5 minutes ago", "3 hours ago"
function timeAgo(then, now) {
  const minutes = Math.max(Math.round((now - then) / 60_000), 0);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
}
