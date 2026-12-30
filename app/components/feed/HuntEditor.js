"use client";

import { useState } from "react";
import { MAX_HUNTS, PICKUP_MILES, cleanHunt, cleanPostcode, huntSummary } from "@/lib/hunts";
import { suggestHunts } from "@/lib/huntSuggest";

const EMPTY = { query: "", name: "", minPrice: "", maxPrice: "", types: ["AUCTION", "BUY_IT_NOW"], condition: "any", maxPay: "", scope: "watches", miles: 25 };

const SCOPES = [
  ["watches", "Watches", "eBay UK's Watches category"],
  ["anywhere", "Other categories", "Watches filed under jewellery, clearance or accessories, which fewer buyers see"],
  ["collection", "Collect nearby", "Listings you can collect near your postcode. Fewer people bid on these"],
  ["charity", "Charity", "Charity listings, including charity shops selling on eBay"],
];

// Add, change, pause and remove hunts
export default function HuntEditor({ hunts, onChange, deals = [], models = [], settings }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  function start(hunt) {
    setEditing(hunt?.id ?? "new");
    setForm(
      hunt
        ? { ...hunt, name: hunt.name === hunt.query ? "" : hunt.name, minPrice: hunt.minPrice ?? "", maxPrice: hunt.maxPrice ?? "", maxPay: hunt.maxPay ?? "" }
        : EMPTY
    );
  }

  function save(e) {
    e.preventDefault();
    const id = editing === "new" ? `${Date.now()}` : editing;
    const hunt = cleanHunt({ ...form, id });
    if (!hunt) return;
    onChange(editing === "new" ? [...hunts, hunt] : hunts.map((entry) => (entry.id === id ? hunt : entry)));
    setEditing(null);
  }

  const set = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));
  const toggleType = (type) =>
    setForm((current) => {
      const has = current.types.includes(type);
      const types = has ? current.types.filter((entry) => entry !== type) : [...current.types, type];
      return { ...current, types: types.length ? types : current.types };
    });

  if (editing) {
    return (
      <form onSubmit={save} className="space-y-4 pb-2">
        <Field label="What to search for" hint="Brand, model or reference, such as Seiko SKX007 or Tissot PRX">
          <input autoFocus value={form.query} onChange={set("query")} placeholder="Seiko 5 automatic" className={INPUT} />
        </Field>
        <Field label="Name (optional)">
          <input value={form.name} onChange={set("name")} placeholder="Shown on the feed" className={INPUT} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From £">
            <input type="number" inputMode="numeric" min="0" value={form.minPrice} onChange={set("minPrice")} placeholder="Any" className={INPUT} />
          </Field>
          <Field label="Up to £">
            <input type="number" inputMode="numeric" min="0" value={form.maxPrice} onChange={set("maxPrice")} placeholder="Any" className={INPUT} />
          </Field>
        </div>
        <p className="-mt-2 text-xs text-zinc-500">eBay only returns listings in this range, so cheap straps and spares stay out.</p>
        <Field group label="Listings">
          <div className="flex gap-2">
            {[["AUCTION", "Auctions"], ["BUY_IT_NOW", "Buy It Now"]].map(([type, label]) => (
              <Toggle key={type} on={form.types.includes(type)} onClick={() => toggleType(type)}>
                {label}
              </Toggle>
            ))}
          </div>
        </Field>
        <Field group label="Condition">
          <div className="flex gap-2">
            {[["any", "Any"], ["used", "Used"], ["new", "New"]].map(([key, label]) => (
              <Toggle key={key} on={form.condition === key} onClick={() => setForm((current) => ({ ...current, condition: key }))}>
                {label}
              </Toggle>
            ))}
          </div>
        </Field>
        <Field group label="Where to look">
          <div className="flex flex-wrap gap-2">
            {SCOPES.map(([key, label]) => (
              <Toggle key={key} on={(form.scope ?? "watches") === key} onClick={() => setForm((current) => ({ ...current, scope: key }))}>
                {label}
              </Toggle>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">{SCOPES.find(([key]) => key === (form.scope ?? "watches"))[2]}.</p>
          {form.scope === "collection" && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {PICKUP_MILES.map((miles) => (
                <Toggle key={miles} on={Number(form.miles) === miles} onClick={() => setForm((current) => ({ ...current, miles }))}>
                  {miles} miles
                </Toggle>
              ))}
              {!cleanPostcode(settings?.postcode) && <p className="w-full text-[11px] text-amber-200">Add your postcode in Settings first.</p>}
            </div>
          )}
        </Field>
        <Field label="Alert me under £ (optional)" hint="With deal alerts on, you get a notification when one is listed at or under this, postage included">
          <input type="number" inputMode="numeric" min="0" value={form.maxPay} onChange={set("maxPay")} placeholder="No alert" className={INPUT} />
        </Field>
        <div className="flex gap-2 pt-1">
          <button type="submit" disabled={!form.query.trim()} className="flex-1 rounded-xl bg-lime-300 py-2.5 text-sm font-semibold text-lime-950 hover:bg-lime-200 disabled:opacity-40">
            Save hunt
          </button>
          <button type="button" onClick={() => setEditing(null)} className="rounded-xl px-4 py-2.5 text-sm text-zinc-300 ring-1 ring-white/10 hover:bg-white/5">
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-2 pb-2">
      {hunts.length === 0 && <p className="text-sm text-zinc-400">No hunts yet. Add the watches you're after.</p>}
      {hunts.map((hunt) => (
        <div key={hunt.id} className={`flex items-center gap-3 rounded-2xl bg-ink-800 p-3 ring-1 ring-white/[0.06] ${hunt.paused ? "opacity-60" : ""}`}>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-zinc-100">{hunt.name}</div>
            <div className="truncate text-xs text-zinc-500">
              {hunt.name !== hunt.query && `${hunt.query} · `}
              {huntSummary(hunt)}
              {hunt.paused && " · paused"}
            </div>
          </div>
          <button type="button" onClick={() => onChange(hunts.map((entry) => (entry.id === hunt.id ? { ...entry, paused: !entry.paused } : entry)))} className={SMALL}>
            {hunt.paused ? "Resume" : "Pause"}
          </button>
          <button type="button" onClick={() => start(hunt)} className={SMALL}>
            Edit
          </button>
          <button
            type="button"
            onClick={() => onChange(hunts.filter((entry) => entry.id !== hunt.id))}
            aria-label={`Remove ${hunt.name}`}
            className="rounded-full px-2 py-1 text-sm text-zinc-500 hover:text-rose-300"
          >
            ✕
          </button>
        </div>
      ))}
      <Suggestions hunts={hunts} deals={deals} models={models} settings={settings} onAdd={(hunt) => onChange([...hunts, { ...hunt, id: `${Date.now()}` }])} />
      <button
        type="button"
        disabled={hunts.length >= MAX_HUNTS}
        onClick={() => start(null)}
        className="mt-2 w-full rounded-2xl border border-dashed border-white/15 py-3 text-sm font-medium text-lime-300 hover:bg-white/[0.03] disabled:opacity-40"
      >
        {hunts.length >= MAX_HUNTS ? `${MAX_HUNTS} hunts is the most` : "+ New hunt"}
      </button>
    </div>
  );
}

// Hunts the app thinks are worth adding, from your sales and the price index
function Suggestions({ hunts, deals, models, settings, onAdd }) {
  if (hunts.length >= MAX_HUNTS) return null;
  const list = suggestHunts({ deals, models, hunts, settings });
  if (!list.length) return null;
  return (
    <div className="mt-4">
      <div className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">Suggested</div>
      <div className="space-y-2">
        {list.map(({ hunt, reason }) => (
          <div key={hunt.id} className="flex items-center gap-3 rounded-2xl bg-lime-300/[0.06] p-3 ring-1 ring-lime-300/20">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-zinc-100">{hunt.query}</div>
              <div className="text-xs text-zinc-400">
                {reason}. Hunt {huntSummary(hunt)}?
              </div>
            </div>
            <button type="button" onClick={() => onAdd(hunt)} className="rounded-full bg-lime-300 px-3 py-1.5 text-xs font-semibold text-lime-950 hover:bg-lime-200">
              Add
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const INPUT =
  "w-full rounded-xl bg-black/30 px-3 py-2.5 text-sm text-zinc-100 outline-none ring-1 ring-white/10 placeholder:text-zinc-600 focus:ring-lime-300/50";
const SMALL = "rounded-full px-2.5 py-1 text-xs text-zinc-300 ring-1 ring-white/10 hover:bg-white/5";

// A group of buttons sits in a div: a label would pass taps on to its
// first button
function Field({ label, hint, children, group = false }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block">
      <span className="mb-1.5 block text-xs font-medium text-zinc-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </Tag>
  );
}

function Toggle({ on, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium ring-1 transition ${
        on ? "bg-white text-ink-950 ring-white" : "text-zinc-300 ring-white/10 hover:bg-white/5"
      }`}
    >
      {children}
    </button>
  );
}
