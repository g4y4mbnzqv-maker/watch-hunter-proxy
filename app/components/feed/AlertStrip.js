"use client";

import { useEffect, useState } from "react";

const SHOWN = 4;
const RECENT_MS = 24 * 60 * 60_000;

// What the scheduled check found in the last day, at the top of the feed
export default function AlertStrip({ now }) {
  const [alerts, setAlerts] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch("/api/alerts/inbox")
      .then((res) => (res.ok ? res.json() : { alerts: [] }))
      .then((data) => setAlerts(data.alerts ?? []))
      .catch(() => {});
  }, []);

  const recent = alerts.filter((alert) => now - alert.at < RECENT_MS);
  if (!recent.length) return null;

  return (
    <section className="mb-5 rounded-2xl bg-sky-400/[0.07] p-4 ring-1 ring-sky-400/20">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex w-full items-center justify-between text-left">
        <span className="text-sm font-semibold text-sky-100">
          Found while you were away <span className="ml-1 font-normal tabular-nums text-sky-200/70">{recent.length}</span>
        </span>
        <span className="text-xs text-sky-200/70">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <ul className="mt-3 space-y-2">
          {recent.slice(0, open === "all" ? recent.length : SHOWN).map((alert) => (
            <li key={alert.id}>
              <a href={alert.url ?? "#"} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-ink-900/60 px-3 py-2 hover:bg-ink-900">
                <div className="line-clamp-1 text-sm text-zinc-100">{alert.title}</div>
                <div className="line-clamp-1 text-xs text-zinc-400">{alert.body}</div>
              </a>
            </li>
          ))}
          {recent.length > SHOWN && open !== "all" && (
            <button type="button" onClick={() => setOpen("all")} className="text-xs text-sky-200 hover:underline">
              Show all {recent.length}
            </button>
          )}
        </ul>
      )}
    </section>
  );
}
