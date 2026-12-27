"use client";

import { useEffect, useRef } from "react";

// Panels and viewers open over the page, newest last. The page behind stays
// still while any is open, and Escape closes only the top one. Counting
// them means closing one never frees the page while another is still open,
// whatever order they close in.
const open = [];
let saved = null;

function lockPage() {
  const html = document.documentElement;
  saved = { html: html.style.overflow, body: document.body.style.overflow };
  html.style.overflow = "hidden";
  document.body.style.overflow = "hidden";
}

function unlockPage() {
  document.documentElement.style.overflow = saved?.html ?? "";
  document.body.style.overflow = saved?.body ?? "";
  saved = null;
}

function onKey(e) {
  if (e.key === "Escape" && open.length) open[open.length - 1].current?.();
}

// Opens a layer for as long as the component is on screen. onEscape can
// change between renders without the layer closing and reopening.
export function useLayer(onEscape) {
  const handler = useRef(onEscape);
  handler.current = onEscape;

  useEffect(() => {
    if (!open.length) {
      lockPage();
      window.addEventListener("keydown", onKey);
    }
    open.push(handler);
    return () => {
      open.splice(open.indexOf(handler), 1);
      if (!open.length) {
        window.removeEventListener("keydown", onKey);
        unlockPage();
      }
    };
  }, []);
}
