import { brandFromTitle } from "./brands";
import { extractModelRef } from "./models";
import { calibreFrom } from "./seikoSerial";

// "Frankenwatches": Seikos built from mixed or aftermarket parts and sold
// as original. Words in the title that say it's been changed:
const MODDED = /\b(mod|mods|modded|custom|aftermarket|nh35a?|nh36a?|redial|redialled|refinished dial|service dial|replacement dial|franken)\b/i;

// What the movement should do, for calibres where it's a giveaway
const MOVEMENT_TELLS = {
  "7S26": "The 7S26 doesn't hack (stop the seconds hand when you pull the crown) or hand-wind. One that does has had its movement swapped.",
  6309: "The 6309 doesn't hack or hand-wind. One that does has had its movement swapped.",
  "4R36": "The 4R36 hacks and hand-winds. One that doesn't may have the wrong movement.",
};

const CHECKS = [
  "Dial: printing should be crisp and centred, with the logo and text straight. Blurry or thick print points to a redial.",
  "Lume: the dial markers and hands should have aged to the same colour. Bright hands on a yellowed dial were swapped.",
  "Caseback: the reference on the back should match the watch, and the serial's year should fit the model. Try the Seiko caseback lookup under Tools.",
  "Bezel insert: on divers, aftermarket inserts are common. Compare the font and the pip at 12 with photos of an original.",
  "Crystal: a raised, very clear or blue-tinted crystal is often an aftermarket sapphire, which some buyers mark down.",
  "Ask for a photo of the movement. The calibre printed on it should match the caseback.",
];

// The checklist for a listing, or null when it isn't a Seiko. modded lists
// title words that say parts were changed.
export function frankenChecks(item) {
  const title = item?.title ?? "";
  if (brandFromTitle(title) !== "Seiko") return null;
  // The model or caseback reference, else a calibre named on its own
  const calibre =
    calibreFrom(item.modelRef ?? extractModelRef(title) ?? "") ??
    title
      .split(/[^0-9A-Za-z]+/)
      .map((word) => calibreFrom(word))
      .find(Boolean) ??
    null;
  const modded = title.match(MODDED)?.[0] ?? null;
  return {
    modded,
    movement: calibre ? MOVEMENT_TELLS[calibre] ?? null : null,
    checks: CHECKS,
  };
}
