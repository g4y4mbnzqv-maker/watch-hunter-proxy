// Well-known Seiko case references and the names collectors and sellers
// use for them. The caseback shows the reference, such as 6309-7040; eBay
// titles more often use the nickname, so both are searched. Only references
// with a settled nickname are listed.

const MODELS = [
  { refs: ["6309-7040", "6309-7049"], name: "Turtle", kind: "automatic diver, about 1976 to 1988" },
  { refs: ["6306-7001"], name: "Turtle", kind: "automatic diver with day-date, late 1970s to 1980s" },
  { refs: ["6105-8110", "6105-8119"], name: "Captain Willard", kind: "automatic diver, about 1970 to 1977" },
  { refs: ["6105-8000", "6105-8009"], name: "6105 diver", kind: "automatic diver, about 1968 to 1970" },
  { refs: ["6217-8000", "6217-8001"], name: "62MAS", kind: "Seiko's first diver, about 1965 to 1968" },
  { refs: ["6139-6002", "6139-6000"], name: "Pogue", kind: "automatic chronograph, about 1970 to 1979" },
  { refs: ["6138-0040"], name: "Bullhead", kind: "automatic chronograph, 1970s" },
  { refs: ["6159-7010"], name: "Grandfather Tuna", kind: "600m diver, 1970s" },
  { refs: ["7548-700B", "7548-7000"], name: "7548 diver", kind: "quartz diver, about 1978 to 1988" },
  { refs: ["H558-5000", "H558-5009"], name: "Arnie", kind: "quartz analogue-digital diver, 1980s" },
  { refs: ["7S26-0020"], name: "SKX007", kind: "automatic diver, 1996 to 2019" },
  { refs: ["4R36-04Y0"], name: "Turtle", kind: "modern automatic diver, SRP77x, from 2016" },
];

function normalise(text) {
  return String(text ?? "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[–—]/g, "-");
}

// The model for a caseback reference, or null. Accepts "6309 7040",
// "6309-7040" and "63097040".
export function seikoModel(reference) {
  const text = normalise(reference);
  const match = text.match(/^([0-9A-Z]{4})-?([0-9A-Z]{4})$/);
  if (!match) return null;
  const ref = `${match[1]}-${match[2]}`;
  const model = MODELS.find((entry) => entry.refs.includes(ref));
  return model ? { ref, name: model.name, kind: model.kind } : null;
}

// The title to price it by, as eBay sellers write it
export function pricingTitle(model) {
  return model.name.startsWith("SKX") ? `Seiko ${model.name}` : `Seiko ${model.ref} ${model.name}`;
}

// eBay searches for it: listed now, and sold in the last 90 days
export function ebaySearchLinks(model) {
  const words = model.name.startsWith("SKX") ? `Seiko ${model.name}` : `Seiko ${model.ref} ${model.name}`;
  const base = `https://www.ebay.co.uk/sch/i.html?_nkw=${encodeURIComponent(words)}&_sacat=31387`;
  return { forSale: base, sold: `${base}&LH_Sold=1&LH_Complete=1` };
}
