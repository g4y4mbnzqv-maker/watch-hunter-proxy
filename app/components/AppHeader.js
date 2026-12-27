"use client";

import UsageMeter from "./UsageMeter";

export const TABS = [
  { key: "hunt", label: "Hunt", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" },
  { key: "watchlist", label: "Saved", icon: "M6 3h12v18l-6-4-6 4V3z" },
  { key: "deals", label: "Sales", icon: "M4 19V9M10 19V5M16 19v-7M22 19H2" },
  { key: "tools", label: "Tools", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" },
];

// The bar along the top, with the tabs on a bigger screen
export default function AppHeader({ mode, onModeChange, watchCount, usage, showSettings, onToggleSettings }) {
  return (
    <header className="sticky top-0 z-30 mb-5 bg-ink-950/85 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-[0_0_0_100vmax_rgba(8,10,14,0.85),0_1px_0_100vmax_rgba(255,255,255,0.05)] backdrop-blur-xl [clip-path:inset(0_-100vmax)]">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => onModeChange("hunt")} className="flex items-center gap-2.5">
          <img src="/icons/icon-192.png" alt="" className="h-8 w-8 rounded-xl ring-1 ring-white/10" />
          <span className="text-lg font-bold tracking-tight text-white">
            Watch<span className="text-lime-300">Hunter</span>
          </span>
        </button>

        <nav className="ml-4 hidden gap-1 sm:flex">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onModeChange(tab.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                mode === tab.key ? "bg-white text-ink-950" : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {tab.label}
              {tab.key === "watchlist" && watchCount > 0 && <span className="ml-1.5 tabular-nums opacity-60">{watchCount}</span>}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden md:block">
            <UsageMeter usage={usage} />
          </div>
          <button
            type="button"
            onClick={onToggleSettings}
            aria-pressed={showSettings}
            aria-label="Settings"
            title="Settings"
            className={`flex h-9 w-9 items-center justify-center rounded-full ring-1 transition ${
              showSettings ? "bg-white text-ink-950 ring-white" : "text-zinc-300 ring-white/15 hover:bg-white/5"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}

// Tabs along the bottom on a phone, in reach of a thumb
export function BottomNav({ mode, onModeChange, watchCount }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-ink-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden">
      <div className="mx-auto flex max-w-md">
        {TABS.map((tab) => {
          const on = mode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onModeChange(tab.key)}
              aria-current={on ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${on ? "text-lime-300" : "text-zinc-500"}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={tab.icon} />
              </svg>
              {tab.label}
              {tab.key === "watchlist" && watchCount > 0 && (
                <span className="absolute right-[calc(50%-1.25rem)] top-1.5 rounded-full bg-lime-300 px-1.5 text-[10px] font-bold leading-4 text-lime-950">{watchCount}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
