"use client";

import { useEffect } from "react";

// A panel that slides up from the bottom on a phone and sits in the middle
// on a bigger screen. Escape or a tap outside closes it.
export default function Sheet({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-ink-900 pb-[max(1rem,env(safe-area-inset-bottom))] ring-1 ring-white/10 sm:rounded-3xl ${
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
