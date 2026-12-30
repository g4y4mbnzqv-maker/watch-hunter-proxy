"use client";

import { useState } from "react";
import { analyse } from "@/lib/profit";
import { fakeSignals } from "@/lib/fakeScore";
import { readJson } from "../client/readJson";
import { formatGbp } from "./format";

const SITES = {
  etsy: {
    name: "Etsy",
    body: "Vintage and pre-owned watches from UK Etsy shops, newest first, priced against eBay. Etsy doesn't say the postage until you open the listing.",
    setup: [
      "Sign in at etsy.com/developers and choose Create a new app. It's free.",
      "Copy the app's Keystring and Shared secret.",
      "In Vercel, open the project, then Settings, Environment Variables. Add ETSY_API_KEY with the keystring and ETSY_SHARED_SECRET with the shared secret.",
      "Redeploy. Etsy may take a day or two to approve a new app.",
    ],
  },
  reddit: {
    name: "Reddit",
    body: "Posts on r/Watchexchange from the last month. Most sellers are in the US and price in dollars, so add import VAT (20%), courier fees and possibly duty.",
    setup: [
      "Sign in to Reddit, go to reddit.com/prefs/apps and choose Create app.",
      'Pick "script", name it Watch Hunter, and put any web address in the redirect box.',
      "Copy the code under the app name (the client ID) and the secret.",
      "In Vercel, add REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET under Settings, Environment Variables, then redeploy.",
    ],
  },
};

// Searches Etsy and r/Watchexchange, which have free official APIs
export default function OtherSites({ settings }) {
  const [site, setSite] = useState("etsy");
  const [query, setQuery] = useState("");
  const [state, setState] = useState({ status: "idle" });

  async function search(e) {
    e?.preventDefault();
    if (!query.trim()) return;
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/elsewhere?${new URLSearchParams({ site, q: query.trim() })}`);
      const data = await readJson(res);
      if (!res.ok || data.error) throw new Error(data.message || `Search failed (${res.status})`);
      setState({ status: "done", ...data });
    } catch (err) {
      setState({ status: "error", message: err.message });
    }
  }

  const info = SITES[site];
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {Object.entries(SITES).map(([key, entry]) => (
          <button
            key={key}
            type="button"
            aria-pressed={site === key}
            onClick={() => {
              setSite(key);
              setState({ status: "idle" });
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ${site === key ? "bg-lime-300 text-lime-950 ring-lime-200" : "text-zinc-300 ring-white/15"}`}
          >
            {entry.name}
          </button>
        ))}
      </div>
      <p className="text-sm text-zinc-400">{info.body}</p>
      <form onSubmit={search} className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Brand or model, such as Seiko 6309"
          aria-label="Brand or model"
          className="min-w-0 flex-1 rounded-xl bg-black/30 px-3 py-2.5 text-sm text-zinc-100 outline-none ring-1 ring-white/10 focus:ring-lime-300"
        />
        <button type="submit" disabled={state.status === "loading" || !query.trim()} className="rounded-xl bg-lime-300 px-5 text-sm font-semibold text-lime-950 disabled:opacity-50">
          {state.status === "loading" ? "Searching…" : "Search"}
        </button>
      </form>

      {state.status === "error" && <p className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200 ring-1 ring-rose-400/30">{state.message}</p>}

      {state.status === "done" && state.configured === false && (
        <div className="rounded-2xl bg-ink-800 p-4 text-sm text-zinc-300 ring-1 ring-white/[0.06]">
          <p className="font-semibold text-zinc-100">{info.name} needs a free key first</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-zinc-400">
            {info.setup.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-zinc-500">Don't paste keys into a chat. They only go in Vercel.</p>
        </div>
      )}

      {state.status === "done" && state.configured && !state.results.length && <p className="text-sm text-zinc-400">Nothing found for that search.</p>}

      {state.status === "done" && state.configured && state.site === "etsy" && <EtsyResults results={state.results} settings={settings} />}
      {state.status === "done" && state.configured && state.site === "reddit" && <RedditResults results={state.results} />}
    </div>
  );
}

function EtsyResults({ results, settings }) {
  const priced = results
    .map((item) => {
      const analysed = analyse(item, settings);
      return { ...analysed, fakeCheck: fakeSignals(analysed) };
    })
    .sort((a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity));
  return (
    <ul className="space-y-2">
      {priced.map((item) => (
        <li key={item.itemId}>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex gap-3 rounded-2xl bg-ink-800 p-2.5 ring-1 ring-white/[0.06] hover:ring-white/15"
          >
            <span className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-700">
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm text-zinc-100">{item.title}</span>
              <span className="mt-1 block text-xs text-zinc-400">
                {formatGbp(item.totalCost)} plus postage
                {item.resale ? ` · resale ${formatGbp(item.resale)}` : " · no eBay price to compare"}
              </span>
              {item.fakeCheck?.level && <span className="mt-1 block text-[11px] text-rose-200">{item.fakeCheck.level === "likely" ? "Likely fake" : "Check it's real"}: {item.fakeCheck.reasons[0]}</span>}
            </span>
            {item.profit !== null && (
              <span className={`shrink-0 self-center text-sm font-semibold tabular-nums ${item.profit > 0 ? "text-lime-300" : "text-zinc-400"}`}>
                {item.profit > 0 ? "+" : ""}
                {formatGbp(item.profit)}
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

function RedditResults({ results }) {
  const symbol = { GBP: "£", USD: "$", EUR: "€" };
  return (
    <ul className="space-y-2">
      {results.map((post) => (
        <li key={post.id}>
          <a href={post.url} target="_blank" rel="noopener noreferrer" className="block rounded-2xl bg-ink-800 p-3 ring-1 ring-white/[0.06] hover:ring-white/15">
            <span className="line-clamp-2 text-sm text-zinc-100">{post.title}</span>
            <span className="mt-1 block text-xs text-zinc-400">
              {post.price ? `${symbol[post.currency] ?? ""}${post.price.toLocaleString("en-GB")}` : "Price in the post"}
              {post.mentionsUk && " · mentions the UK"}
              {" · "}
              {new Date(post.postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
