// A calendar file with a reminder before each auction ends, for the phone's
// calendar app

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Commas, semicolons and backslashes need escaping in calendar text
const escape = (text) => String(text ?? "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");

export function auctionCalendar(items, { minutesBefore = 5, now = Date.now() } = {}) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Watch Hunter//Auctions//EN", "CALSCALE:GREGORIAN"];
  for (const item of items) {
    const end = Date.parse(item.endTime);
    if (!(end > now)) continue;
    const limit = item.maxBid > 0 ? ` Bid up to £${item.maxBid}.` : "";
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.itemId}@watch-hunter`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(end - minutesBefore * 60_000)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${escape(`Auction ends: ${item.title}`)}`,
      `DESCRIPTION:${escape(`Now £${Math.round(item.totalCost)}.${limit}`)}`,
      `URL:${item.url ?? ""}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escape(`Ends in ${minutesBefore} minutes`)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

// Profitable auctions ending within hours, soonest first
export function tonightsPlan(items, { hours = 12, now = Date.now() } = {}) {
  return items
    .filter((item) => {
      if (item.listingType === "BUY_IT_NOW" || !item.endTime) return false;
      const left = Date.parse(item.endTime) - now;
      return left > 0 && left <= hours * 3_600_000 && item.status === "deal";
    })
    .sort((a, b) => Date.parse(a.endTime) - Date.parse(b.endTime));
}
