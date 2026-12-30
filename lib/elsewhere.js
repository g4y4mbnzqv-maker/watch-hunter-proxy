import { modelKey } from "./models";

// Words that make a search on another site worse
const FILLER = /^(mens|men's|gents|gent's|ladies|womens|vintage|rare|watch|watches|wristwatch|automatic|quartz|working|boxed|genuine|original|the|and|with|for|l@@k|look|new|used)$/i;

// A short search for the same watch: the model where we know it, else the
// first few useful words of the title
export function elsewhereQuery(item) {
  const key = modelKey(item);
  if (key) return key;
  return String(item.title ?? "")
    .replace(/[^\p{L}\p{N}&' -]/gu, " ")
    .split(/\s+/)
    .filter((word) => word && !FILLER.test(word) && (word.length > 1 || /\d/.test(word)))
    .slice(0, 3)
    .join(" ");
}

// Searches on sites with no free API, which the app can't read but you can
export function elsewhereLinks(item) {
  const query = elsewhereQuery(item);
  if (!query) return [];
  const q = encodeURIComponent(query);
  return [
    { name: "Vinted", url: `https://www.vinted.co.uk/catalog?search_text=${q}` },
    { name: "Facebook Marketplace", url: `https://www.facebook.com/marketplace/search/?query=${q}` },
    { name: "Gumtree", url: `https://www.gumtree.com/search?search_category=all&q=${q}` },
    { name: "Etsy", url: `https://www.etsy.com/uk/search?q=${q}` },
    { name: "UK auction houses", url: `https://www.the-saleroom.com/en-gb/search-results?searchTerm=${q}` },
  ];
}
