"use client";

import ConditionFilter from "../ConditionFilter";
import { MOVEMENT_CHOICES } from "@/lib/movement";

const GENDERS = [
  ["all", "All watches"],
  ["mens", "Men's and unisex"],
  ["ladies", "Ladies'"],
];
const GOOD_OR_BETTER = ["new", "excellent", "good"];

// Every filter the feed uses, in one place
export default function FilterSheet({ filters, onChange, onClear }) {
  return (
    <div className="space-y-5 pb-2">
      <Group label="Who it's for">
        {GENDERS.map(([key, label]) => (
          <Choice key={key} on={filters.gender === key} onClick={() => onChange("gender", key)}>
            {label}
          </Choice>
        ))}
      </Group>
      <Group label="Movement">
        {MOVEMENT_CHOICES.map(([key, label]) => (
          <Choice key={key} on={filters.movement === key} onClick={() => onChange("movement", key)}>
            {label}
          </Choice>
        ))}
      </Group>
      <div>
        <div className="text-xs font-medium text-zinc-300">Condition, from the listing</div>
        <ConditionFilter selected={filters.grades} onChange={(grades) => onChange("grades", grades)} goodOrBetter={GOOD_OR_BETTER} />
      </div>
      <div className="space-y-2">
        <Check checked={filters.hideFakes} onChange={(value) => onChange("hideFakes", value)}>
          Hide likely fakes (you can still see them under Hidden)
        </Check>
        <Check checked={filters.hideRisky} onChange={(value) => onChange("hideRisky", value)}>
          Hide sellers with low or little feedback
        </Check>
        <Check checked={filters.guaranteedOnly} onChange={(value) => onChange("guaranteedOnly", value)}>
          Only eBay Authenticity Guarantee listings
        </Check>
      </div>
      <p className="text-xs text-zinc-500">Your maximum spend and minimum profit are in Settings. Price ranges belong to each hunt.</p>
      <button type="button" onClick={onClear} className="w-full rounded-xl py-2.5 text-sm text-zinc-200 ring-1 ring-white/10 hover:bg-white/5">
        Clear all filters
      </button>
    </div>
  );
}

function Group({ label, children }) {
  return (
    <div>
      <div className="mb-2 text-xs font-medium text-zinc-300">{label}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Choice({ on, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full px-3.5 py-1.5 text-sm ring-1 transition ${on ? "bg-white text-ink-950 ring-white" : "text-zinc-300 ring-white/10 hover:bg-white/5"}`}
    >
      {children}
    </button>
  );
}

function Check({ checked, onChange, children }) {
  return (
    <label className="flex items-center gap-3 rounded-xl bg-ink-800 px-3 py-2.5 text-sm text-zinc-200 ring-1 ring-white/[0.06]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-lime-300" />
      {children}
    </label>
  );
}
