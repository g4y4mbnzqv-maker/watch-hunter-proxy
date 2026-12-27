"use client";

import { useEffect, useMemo, useState } from "react";
import { flipPlans, stockValue } from "@/lib/flipPlan";
import { indexModel } from "@/lib/indexKey";
import { extractModelRef } from "@/lib/models";
import { extractModelName } from "@/lib/nicknames";
import { formatGbp } from "./format";

// Each watch in stock with a price to list at, its break-even and the best
// time to end an auction
export default function FlipPlanner({ deals, settings, onOpenSales }) {
  const [index, setIndex] = useState(null);

  useEffect(() => {
    fetch("/api/index")
      .then((res) => (res.ok ? res.json() : null))
      .then(setIndex)
      .catch(() => setIndex(null));
  }, []);

  const plans = useMemo(() => {
    const byKey = new Map((index?.models ?? []).filter((model) => model.condition !== "NEW").map((model) => [model.modelKey, model.median]));
    const medians = {};
    for (const deal of deals) {
      const ref = extractModelRef(deal.title ?? "");
      const model = indexModel({ modelRef: ref, modelName: ref ? null : extractModelName(deal.title ?? "") });
      if (model && byKey.has(model.key)) medians[deal.id] = byKey.get(model.key);
    }
    return flipPlans(deals, settings, { timing: index?.timing?.best ?? null, medians });
  }, [deals, settings, index]);

  if (!plans.length) {
    return <p className="rounded-2xl bg-ink-800 p-5 text-sm text-zinc-400 ring-1 ring-white/[0.06]">Nothing in stock. Watches you log as bought show up here with a plan.</p>;
  }

  const value = stockValue(plans, settings);

  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-ink-800 p-4 ring-1 ring-white/[0.06]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Stock value today</h3>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Figure label="Paid" value={formatGbp(value.paid)} />
          <Figure label="Worth now" value={value.valued ? formatGbp(value.worth) : "–"} strong />
          <Figure label={value.gain >= 0 ? "Gain" : "Loss"} value={value.valued ? formatGbp(Math.abs(value.gain)) : "–"} />
        </dl>
        <p className="mt-2 text-xs text-zinc-500">
          {value.valued
            ? `Today's eBay asking prices at your ${settings.resalePercent}% Expected sale price, for ${value.valued} of ${value.count} ${
                value.count === 1 ? "watch" : "watches"
              }. The gain compares those against what you paid for them.`
            : "None of your stock is in the price index yet, so it can't be valued."}
          {value.valued > 0 && value.valued < value.count && " The rest aren't in the price index yet."}
        </p>
      </section>
      {plans[0].when && (
        <p className="text-sm text-zinc-400">
          Auctions in your price index have done best ending on <span className="text-zinc-100">{plans[0].when}</span>.
        </p>
      )}
      {plans.map((plan) => (
        <article key={plan.deal.id} className="rounded-2xl bg-ink-800 p-4 ring-1 ring-white/[0.06]">
          <div className="flex items-start justify-between gap-3">
            <h3 className="line-clamp-2 text-sm font-medium text-zinc-100">{plan.deal.title}</h3>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${plan.step === "listed" ? "bg-sky-400/15 text-sky-200" : "bg-amber-400/15 text-amber-200"}`}>
              {plan.step === "listed" ? "Listed" : "To list"}
            </span>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Figure label="List at" value={formatGbp(plan.listAt)} strong />
            <Figure label="Target" value={formatGbp(plan.target)} />
            <Figure label="Break-even" value={formatGbp(plan.floor)} />
          </dl>
          <p className="mt-2 text-xs text-zinc-500">
            {plan.median ? `eBay asking prices are around ${formatGbp(plan.median)}. ` : "No asking prices for this model in the index yet. "}
            {plan.daysHeld !== null && `Held ${plan.daysHeld} ${plan.daysHeld === 1 ? "day" : "days"}.`}
          </p>
        </article>
      ))}
      <button type="button" onClick={onOpenSales} className="w-full rounded-xl py-2.5 text-sm text-zinc-300 ring-1 ring-white/10 hover:bg-white/5">
        Open the sales log
      </button>
    </div>
  );
}

function Figure({ label, value, strong }) {
  return (
    <div className="rounded-xl bg-black/25 px-2 py-2">
      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 font-semibold tabular-nums ${strong ? "text-lime-300" : "text-zinc-100"}`}>{value}</dd>
    </div>
  );
}
