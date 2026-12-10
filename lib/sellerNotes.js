// Your own marks on sellers: "trust" after a good purchase, "avoid" after a
// bad one, and sellers you follow for their new listings. Kept as
// { [username]: { mark, at, follow, name } } and synced like settings.

export const SELLER_MARKS = ["trust", "avoid"];

// The mark you gave a listing's seller, or null
export function sellerMark(notes, seller) {
  const name = seller?.username;
  if (!name || !notes || typeof notes !== "object") return null;
  const mark = notes[name.toLowerCase()]?.mark;
  return SELLER_MARKS.includes(mark) ? mark : null;
}

// Most sellers followed; each costs one eBay call per alert check
export const MAX_FOLLOWED = 10;

// Keeps an entry only while it still holds a mark or a follow
function tidy(next, key, entry) {
  if (entry.mark || entry.follow) next[key] = entry;
  else delete next[key];
  return next;
}

// notes with a seller's mark set, changed or (with null) cleared
export function withSellerMark(notes, username, mark, now = Date.now()) {
  const next = { ...(notes && typeof notes === "object" ? notes : {}) };
  const key = String(username ?? "").toLowerCase();
  if (!key) return next;
  const { mark: _old, at: _at, ...rest } = next[key] ?? {};
  return tidy(next, key, mark && SELLER_MARKS.includes(mark) ? { ...rest, mark, at: now } : rest);
}

export function isFollowed(notes, seller) {
  const name = seller?.username;
  return Boolean(name && notes && typeof notes === "object" && notes[name.toLowerCase()]?.follow);
}

// notes with a seller followed or (with false) unfollowed
export function withFollow(notes, username, follow, now = Date.now()) {
  const next = { ...(notes && typeof notes === "object" ? notes : {}) };
  const key = String(username ?? "").toLowerCase();
  if (!key) return next;
  const { follow: _old, followedAt: _at, ...rest } = next[key] ?? {};
  return tidy(next, key, follow ? { ...rest, follow: true, followedAt: now, name: String(username) } : rest);
}

// The sellers you follow, newest first: [{ key, name, followedAt }]
export function followedSellers(notes) {
  if (!notes || typeof notes !== "object") return [];
  return Object.entries(notes)
    .filter(([, entry]) => entry?.follow)
    .map(([key, entry]) => ({ key, name: entry.name || key, followedAt: entry.followedAt ?? 0 }))
    .sort((a, b) => b.followedAt - a.followedAt);
}

// A seller's watches for sale on eBay UK
export function sellerSearchUrl(name) {
  return `https://www.ebay.co.uk/sch/i.html?_ssn=${encodeURIComponent(name)}&_sacat=31387`;
}
