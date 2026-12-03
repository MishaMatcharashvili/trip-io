import type { LonLat } from "../geo.ts";

// Open Location Codes ("plus codes"), as Google writes them into an address:
// "HXCQ+QGJ, რუსთავი". The short form drops the first four digits and means the
// nearest such code to the town named beside it. Decoding is arithmetic
// (github.com/google/open-location-code, specification.md): nothing is looked up.

const DIGITS = "23456789CFGHJMPQRVWX";
/** Degrees each of the five digit pairs steps by. */
const STEPS = [20, 1, 0.05, 0.0025, 0.000125] as const;

const IN_TEXT =
  /(?<![\w+])((?:[23456789CFGHJMPQRVWX]{8}|[23456789CFGHJMPQRVWX]{4})\+[23456789CFGHJMPQRVWX]{2,3})(?![\w+])/i;

/** The plus code written in a line of address, if there is one. */
export const findPlusCode = (text: string): string | null =>
  text.match(IN_TEXT)?.[1].toUpperCase() ?? null;

/** The middle of the cell a full code names. */
function decodeFull(digits: string): LonLat {
  let lat = -90;
  let lon = -180;
  let [latCell, lonCell] = [0, 0];
  for (const [i, step] of STEPS.entries()) {
    lat += DIGITS.indexOf(digits[2 * i]) * step;
    lon += DIGITS.indexOf(digits[2 * i + 1]) * step;
    [latCell, lonCell] = [step, step];
  }
  // An eleventh digit splits the cell into five rows of four.
  if (digits.length > 10) {
    const d = DIGITS.indexOf(digits[10]);
    latCell /= 5;
    lonCell /= 4;
    lat += Math.floor(d / 4) * latCell;
    lon += (d % 4) * lonCell;
  }
  return [lon + lonCell / 2, lat + latCell / 2];
}

/** The first four digits of the code a point lies in: its one-degree cell. */
function degreeCell([lon, lat]: LonLat): string {
  const [y, x] = [lat + 90, lon + 180];
  return [y / 20, x / 20, y % 20, x % 20]
    .map((v) => DIGITS[Math.floor(v)])
    .join("");
}

/**
 * Where a code is. A short code is read as the one nearest `near`, which is
 * right when `near` is within half a degree of it, as a town is of its streets.
 */
export function decodePlusCode(code: string, near: LonLat): LonLat | null {
  const found = findPlusCode(code);
  if (!found) return null;
  const [head, tail] = found.split("+");
  if (head.length === 8) return decodeFull(head + tail);
  const [lon, lat] = decodeFull(degreeCell(near) + head + tail);
  const nearest = (value: number, to: number) =>
    value - to > 0.5 ? value - 1 : to - value > 0.5 ? value + 1 : value;
  return [nearest(lon, near[0]), nearest(lat, near[1])];
}
