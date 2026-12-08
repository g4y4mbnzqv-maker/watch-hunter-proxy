// When a Seiko was made, from the serial number on its caseback. The first
// digit is the last digit of the year and the second is the month: 1 to 9,
// then O (or 0) for October, N for November and D for December. 641234 is
// April of a year ending in 6.
//
// One digit can't say which decade, so the movement calibre (the first four
// characters of the caseback reference, such as 6309 in 6309-7040) narrows
// it down. The production years below are approximate.

export const CALIBRES = {
  6217: { from: 1965, to: 1968, label: "62MAS diver" },
  6119: { from: 1966, to: 1979, label: "Seiko 5 automatic" },
  6105: { from: 1968, to: 1977, label: "diver" },
  6139: { from: 1969, to: 1979, label: "automatic chronograph" },
  6138: { from: 1970, to: 1979, label: "automatic chronograph" },
  6309: { from: 1976, to: 1988, label: "automatic, Turtle and Seiko 5" },
  7548: { from: 1978, to: 1988, label: "quartz diver" },
  7002: { from: 1988, to: 1996, label: "automatic diver" },
  "7S26": { from: 1996, to: 2019, label: "automatic, SKX and Seiko 5" },
  "7S36": { from: 1996, to: 2019, label: "automatic, Seiko 5" },
  "6R15": { from: 2006, to: null, label: "automatic" },
  "4R35": { from: 2011, to: null, label: "automatic" },
  "4R36": { from: 2011, to: null, label: "automatic, Turtle and Samurai" },
};

// Model families and the calibre inside them
const MODEL_CALIBRES = [
  [/^SKX/i, "7S26"],
  [/^SNK/i, "7S26"],
  [/^SNZG/i, "7S36"],
  [/^SRP/i, "4R36"],
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_CODES = { O: 10, 0: 10, N: 11, D: 12 };

// Years Seiko serials in this format cover
const FIRST_YEAR = 1960;
// Allowance either side of a calibre's production years
const MARGIN_YEARS = 1;

// The calibre from a caseback reference ("6309-7040", "7S26-0020") or a
// model ("SKX007"), or null
export function calibreFrom(reference) {
  const text = String(reference ?? "").trim().toUpperCase();
  if (!text) return null;
  const caseback = text.match(/\b([0-9][0-9A-Z]{3})[- ]?[0-9A-Z]{4}\b/);
  if (caseback && CALIBRES[caseback[1]]) return caseback[1];
  const bare = text.match(/^([0-9][0-9A-Z]{3})$/);
  if (bare && CALIBRES[bare[1]]) return bare[1];
  const model = MODEL_CALIBRES.find(([pattern]) => pattern.test(text));
  return model ? model[1] : null;
}

// Decodes a serial. Returns { error } for one that doesn't fit the format,
// else { month, monthName, years, calibre, calibreInfo }, where years lists
// every possible year, newest first, narrowed by the calibre when known.
export function decodeSerial(serial, { reference, now = new Date() } = {}) {
  const text = String(serial ?? "").replace(/\s+/g, "").toUpperCase();
  if (!text) return { error: "Type the serial number from the caseback." };
  if (!/^[0-9][1-9OND0][0-9]{4,6}$/.test(text)) {
    return {
      error:
        "That doesn't look like a Seiko serial. It's usually six digits on the caseback, such as 641234, and the second character can be O, N or D.",
    };
  }

  const yearDigit = Number(text[0]);
  const monthCode = text[1];
  const month = MONTH_CODES[monthCode] ?? Number(monthCode);

  const thisYear = now.getFullYear();
  const thisMonth = now.getMonth() + 1;
  const calibre = calibreFrom(reference);
  const info = calibre ? CALIBRES[calibre] : null;

  const years = [];
  for (let year = thisYear; year >= FIRST_YEAR; year--) {
    if (year % 10 !== yearDigit) continue;
    if (year === thisYear && month > thisMonth) continue;
    if (info && (year < info.from - MARGIN_YEARS || year > (info.to ?? thisYear) + MARGIN_YEARS)) continue;
    years.push(year);
  }

  return { month, monthName: MONTHS[month - 1], years, calibre, calibreInfo: info };
}
