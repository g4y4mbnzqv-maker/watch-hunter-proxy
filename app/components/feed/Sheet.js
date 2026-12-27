"use client";

import { useLayer } from "../../client/layers";

// A panel that slides up from the bottom on a phone and sits in the middle
// on a bigger screen. Escape or a tap outside closes it.
export default function Sheet({ title, onClose, children, wide = false }) {
  // Keeps the page still behind the panel; Escape closes it
  useLayer(onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className={`sheet-panel relative w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-ink-900 pb-[max(1rem,env(safe-area-inset-bottom))] ring-1 ring-white/10 sm:rounded-3xl ${
          wide ? "sm:max-w-xl" : "sm:max-w-lg"
        }`}
      >
        <div className="sticky top-0 z-10 bg-ink-900/95 px-5 pb-3 pt-3 backdrop-blur">
          <span className="mx-auto mb-3 block h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
            <button type="button" onClick={onClose} className="rounded-full px-3 py-1.5 text-sm text-zinc-300 ring-1 ring-white/10 hover:bg-white/5">
              Done
            </button>
          </div>
        </div>
        <div className="px-5">{children}</div>
      </div>
    </div>
  );
}
