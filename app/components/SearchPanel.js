"use client";

import { useState } from "react";
import { MOVEMENT_CHOICES } from "@/lib/movement";
import { EUROPE_COUNTRIES } from "@/lib/europe";
import BrandPicker from "./BrandPicker";
import { GEM_MAX_PRICE } from "@/lib/gems";
import ConditionFilter from "./ConditionFilter";
import ListingTypeFilter from "./ListingTypeFilter";
import { GRADES } from "@/lib/condition";

const GOOD_OR_BETTER = ["new", "excellent", "good"];
const GENDER_CHOICES = [
  ["all", "Anyone"],
  ["mens", "Men's"],
  ["ladies", "Ladies'"],
];

// The search box keeps its own text, so typing only redraws this panel
export default function SearchPanel({
  scannedBrand,
  loading,
  paused,
  topProgress,
  onScan,
  onTopDeals,
  onHiddenGems,
  topBrands,
  onTopBrandsChange,
  includeJunk,
  onIncludeJunkChange,
  hideRisky,
  onHideRiskyChange,
  guaranteedOnly,
  onGuaranteedOnlyChange,
  listingTypes,
  onListingTypesChange,
  grades,
  onGradesChange,
  gender = "all",
  onGenderChange,
  movement = "all",
  onMovementChange,
  region = "uk",
  onRegionChange,
}) {
  const [brand, setBrand] = useState("Seiko");
  const busy = loading || paused;

  function scan(searchBrand) {
    const query = searchBrand.trim();
    if (!query) return;
    setBrand(query);
    onScan(query);
  }

  return (
    <section className="mb-6 rounded-3xl bg-zinc-900/60 p-4 ring-1 ring-white/5 backdrop-blur sm:p-5">
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          scan(brand);
        }}
      >
        <div className="relative flex-1">
          <SearchIcon />
          <input
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="w-full rounded-2xl bg-black/30 py-3.5 pl-11 pr-4 text-zinc-50 outline-none ring-1 ring-white/10 transition placeholder:text-zinc-500 focus:ring-2 focus:ring-emerald-400/70"
            placeholder="Brand or model, such as Seiko SKX007"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 px-6 py-3.5 font-semibold text-emerald-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading && !topProgress ? "Scanning…" : "Find deals"}
        </button>
        <button
          type="button"
          onClick={onTopDeals}
          disabled={busy}
          title={`Scan ${topBrands.join(", ")} and show the best deals across all of them`}
          className="rounded-2xl px-5 py-3.5 font-semibold text-emerald-300 ring-1 ring-emerald-400/40 transition hover:bg-emerald-400/10 disabled:opacity-60"
        >
          {topProgress ? `Scanning ${topProgress.done}/${topProgress.total}…` : "Top deals"}
        </button>
      </form>

      <div className="mt-4">
        <BrandPicker
          selected={scannedBrand}
          disabled={busy}
          onPick={scan}
          topBrands={topBrands}
          onTopBrandsChange={onTopBrandsChange}
          onTopDeals={onTopDeals}
        />
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={onHiddenGems}
          disabled={busy}
          className="text-xs font-medium text-amber-300 hover:text-amber-200 disabled:opacity-50"
        >
          ✦ Hidden gems: cheap watches with vague titles, under £{GEM_MAX_PRICE}
        </button>
      </div>

      <details className="group mt-4 border-t border-white/5 pt-3 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs">
          <span className="font-medium text-zinc-300">Filters</span>
          <span className="truncate text-zinc-500">{filterSummary({ listingTypes, grades, includeJunk, hideRisky, guaranteedOnly, gender, movement, region })}</span>
          <span aria-hidden="true" className="text-zinc-500 transition group-open:rotate-180">▾</span>
        </summary>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Sellers in">
        <span className="mr-1 text-zinc-500">Sellers in:</span>
        {[
          ["uk", "the UK"],
          ["europe", EUROPE_COUNTRIES.map((country) => country.name).join(", ")],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={region === key}
            onClick={() => onRegionChange?.(key)}
            className={`rounded-full px-3 py-1 ring-1 ${
              region === key ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/40" : "text-zinc-400 ring-white/10 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {region === "europe" && (
        <p className="mt-1.5 text-[11px] text-zinc-500">
          Prices include postage to the UK and 20% import VAT, plus a £12 courier fee over £135. Watches over £135 that weren't
          made in the EU (Swiss, Japanese) may also owe customs duty. Hidden gems still searches the UK.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Checkbox checked={includeJunk} onChange={onIncludeJunkChange}>
          Include parts and repairs
        </Checkbox>
        <Checkbox checked={hideRisky} onChange={onHideRiskyChange}>
          Hide risky sellers
        </Checkbox>
        <Checkbox checked={guaranteedOnly} onChange={onGuaranteedOnlyChange}>
          Authenticity Guarantee only
        </Checkbox>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Men's or ladies'">
        <span className="mr-1 text-zinc-500">For:</span>
        {GENDER_CHOICES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={gender === key}
            onClick={() => onGenderChange?.(key)}
            className={`rounded-full px-3 py-1 ring-1 ${
              gender === key ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/40" : "text-zinc-400 ring-white/10 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Movement">
        <span className="mr-1 text-zinc-500">Movement:</span>
        {MOVEMENT_CHOICES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={movement === key}
            onClick={() => onMovementChange?.(key)}
            className={`rounded-full px-3 py-1 ring-1 ${
              movement === key ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/40" : "text-zinc-400 ring-white/10 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="text-[11px] text-zinc-500">Titles that don't say stay in.</span>
      </div>

      <div className="mt-3">
        <ListingTypeFilter selected={listingTypes} onChange={onListingTypesChange} />
      </div>

      <ConditionFilter selected={grades} onChange={onGradesChange} goodOrBetter={GOOD_OR_BETTER} />
      </details>
    </section>
  );
}

// The filters in one line, so they can stay folded away
export function filterSummary({ listingTypes, grades, includeJunk, hideRisky, guaranteedOnly, gender, movement, region }) {
  const types =
    listingTypes.length > 1 ? "Auctions and Buy It Now" : listingTypes[0] === "AUCTION" ? "Auctions only" : "Buy It Now only";
  const conditions = grades.length >= GRADES.length ? "any condition" : `${grades.length} of ${GRADES.length} conditions`;
  const extras = [
    region === "europe" && "sellers in Europe",
    includeJunk && "parts included",
    !hideRisky && "risky sellers shown",
    guaranteedOnly && "Authenticity Guarantee only",
    gender === "mens" && "men's",
    gender === "ladies" && "ladies' only",
    movement === "mechanical" && "automatic or hand-wound",
    movement === "battery" && "quartz, solar or kinetic",
  ].filter(Boolean);
  return [types, conditions, ...extras].join(", ");
}

function Checkbox({ checked, onChange, children }) {
  return (
    <label className="flex items-center gap-2 text-xs text-zinc-400">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-emerald-500"
      />
      {children}
    </label>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
