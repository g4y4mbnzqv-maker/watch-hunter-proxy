"use client";

export const TOOLS = [
  { key: "overview", label: "Overview", body: "Profit this month, stock and what's ending" },
  { key: "planner", label: "Flip planner", body: "What to list each watch in stock at, and when" },
  { key: "elsewhere", label: "Etsy and Reddit", body: "Watches for sale on Etsy and r/Watchexchange, priced against eBay" },
  { key: "bids", label: "Bid log", body: "Bids you placed, your win rate and how close the estimates are" },
  { key: "report", label: "Monthly report", body: "Profit, best and worst flips, and time spent, to share" },
  { key: "scan", label: "Brand scan", body: "One brand, Top deals, hidden gems and sellers in Europe" },
  { key: "photo", label: "Price from a photo", body: "Snap a watch and get a guide price" },
  { key: "check", label: "Check a listing", body: "Paste an eBay link or title to price it" },
  { key: "joblots", label: "Job lots", body: "Bundles of watches worth splitting" },
  { key: "seiko", label: "Seiko caseback lookup", body: "Year, month and model from the serial" },
  { key: "index", label: "Price index", body: "What models sell for, and how prices move" },
];

// The tools that sit around the hunt feed
export default function Tools({ onOpen }) {
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold tracking-tight text-white">Tools</h1>
      <p className="mb-5 text-sm text-zinc-400">Everything else Watch Hunter does.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <button
            key={tool.key}
            type="button"
            onClick={() => onOpen(tool.key)}
            className="rounded-2xl bg-ink-800 p-4 text-left ring-1 ring-white/[0.06] transition hover:bg-ink-700 hover:ring-white/15"
          >
            <div className="text-[15px] font-semibold text-zinc-100">{tool.label}</div>
            <div className="mt-1 text-sm text-zinc-400">{tool.body}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ToolHeader({ tool, onBack }) {
  const found = TOOLS.find((entry) => entry.key === tool);
  return (
    <div className="mb-5 flex items-center gap-3">
      <button type="button" onClick={onBack} className="rounded-full px-3 py-1.5 text-sm text-zinc-300 ring-1 ring-white/10 hover:bg-white/5">
        ← Tools
      </button>
      <h1 className="text-xl font-bold tracking-tight text-white">{found?.label}</h1>
    </div>
  );
}
