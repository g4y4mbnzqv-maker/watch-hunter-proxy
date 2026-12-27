"use client";

import { useEffect, useMemo, useState } from "react";
import PriceChart from "../PriceChart";
import { indexModel } from "@/lib/indexKey";
import { formatGbp } from "../format";

const DAYS = 90;

// The last 90 days of prices for a listing's model, from the price index
export default function ModelHistory({ item }) {
  const model = indexModel(item);
  const [history, setHistory] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!model) return;
    let cancelled = false;
    fetch(`/api/index/model?${new URLSearchParams({ key: model.key })}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => !cancelled && (data && !data.error ? setHistory(data) : setFailed(true)))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [model?.key]);

  const view = useMemo(() => {
    if (!history?.asking) return null;
    const from = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const conditions = [...new Set(history.asking.map((point) => point.condition))];
    const condition = conditions.includes(item.conditionGroup) ? item.conditionGroup : conditions.includes("ANY") ? "ANY" : conditions[0];
    const asking = history.asking.filter((point) => point.condition === condition && point.day >= from);
    const closes = (history.closes ?? []).filter((point) => point.day >= from);
    return { asking, closes };
  }, [history, item.conditionGroup]);

  if (!model || failed) return null;
  if (!view) return <p className="mt-4 text-xs text-zinc-500">Loading price history…</p>;
  if (view.asking.length < 2 && !view.closes.length) return null;

  const closeCount = view.closes.reduce((total, point) => total + point.count, 0);
  const latest = view.asking[view.asking.length - 1];
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-zinc-100">{model.label}: last {DAYS} days</h3>
      <p className="mb-2 text-xs text-zinc-500">
        {latest && `Asking about ${formatGbp(latest.median)} now. `}
        {closeCount > 0 ? `${closeCount} auction ${closeCount === 1 ? "result" : "results"} as dots.` : "No auction results yet."}
      </p>
      <PriceChart asking={view.asking} closes={view.closes} />
    </section>
  );
}
