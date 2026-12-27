"use client";

import { useMemo, useState } from "react";
import { monthlyReport, reportMonths, reportText } from "@/lib/report";
import { formatGbp } from "./format";

// One month of flipping, ready to share
export default function MonthlyReport({ deals, settings }) {
  const months = useMemo(() => reportMonths(deals), [deals]);
  const [month, setMonth] = useState(months[0] ?? null);
  const [copied, setCopied] = useState(false);
  const report = useMemo(() => (month ? monthlyReport(deals, settings, month) : null), [deals, settings, month]);

  if (!report) {
    return <p className="rounded-2xl bg-ink-800 p-5 text-sm text-zinc-400 ring-1 ring-white/[0.06]">Log a purchase or a sale to see a monthly report.</p>;
  }

  async function share() {
    const text = reportText(report);
    try {
      if (navigator.share) await navigator.share({ title: `Watch Hunter: ${report.label}`, text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Share sheet closed: nothing to do
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl bg-ink-800 px-3 py-2 text-sm text-zinc-100 ring-1 ring-white/10">
          {months.map((key) => (
            <option key={key} value={key}>
              {monthlyReport([], settings, key).label}
            </option>
          ))}
        </select>
        <button type="button" onClick={share} className="ml-auto rounded-xl bg-lime-300 px-4 py-2 text-sm font-semibold text-lime-950 hover:bg-lime-200">
          {copied ? "Copied" : "Share"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Profit" value={formatGbp(report.profit)} accent={report.profit > 0} />
        <Tile label="Sold" value={report.sold} note={`from ${formatGbp(report.revenue)}`} />
        <Tile label="Bought" value={report.bought} note={`${formatGbp(report.spent)} spent`} />
        <Tile label="Per hour" value={report.perHour === null ? "–" : formatGbp(report.perHour)} note={report.hours ? `${report.hours} hours logged` : "log hours on each sale"} />
      </div>

      {report.flips.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold text-white">Sales, best first</h2>
          <ul className="divide-y divide-white/5 rounded-2xl bg-ink-800 ring-1 ring-white/[0.06]">
            {report.flips.map(({ deal, profit, hours }) => (
              <li key={deal.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="line-clamp-1 text-sm text-zinc-200">{deal.title}</span>
                <span className="shrink-0 text-right">
                  <span className={`block text-sm font-semibold tabular-nums ${profit >= 0 ? "text-lime-300" : "text-rose-300"}`}>
                    {profit > 0 ? "+" : ""}
                    {formatGbp(profit)}
                  </span>
                  {hours > 0 && <span className="block text-[11px] text-zinc-500">{hours}h</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Tile({ label, value, note, accent }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${accent ? "bg-lime-300/10 ring-lime-300/25" : "bg-ink-800 ring-white/[0.06]"}`}>
      <div className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${accent ? "text-lime-300" : "text-zinc-50"}`}>{value}</div>
      {note && <div className="mt-0.5 text-[11px] text-zinc-500">{note}</div>}
    </div>
  );
}
