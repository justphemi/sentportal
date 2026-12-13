// gpa values are kept as text exactly as excel shows them, never
// recalculated. excel stores the full number (3.4545454545...) and shows it
// rounded to the column's decimal places, so we round the same way excel
// does: to the nearest, with halves going up.

// the five point scale's limits. a value outside them is flagged, because
// it means a wrong column was picked.
const lowestGpa = 0;
const highestGpa = 5;

export type GpaProblem = "not-a-number" | "out-of-range";

// rounds a number written as text to a number of decimal places, the way
// excel shows it: to the nearest, with halves going away from zero.
// it works on whole numbers (bigint), so 1.005 rounds to 1.01 like excel,
// not to 1.00 like javascript's toFixed.
export function roundDecimalText(text: string, places: number): string {
  // excel works to 15 significant digits; this also removes binary noise
  // like 3.4500000000000002
  const [mantissa = "0", exponentText = "0"] = Number(text).toExponential(14).split("e");
  const isNegative = mantissa.startsWith("-");
  const digits = BigInt(mantissa.replace("-", "").replace(".", ""));
  // the value is digits × 10^(exponent - 14); we want it × 10^places, rounded
  const shift = Number(exponentText) - 14 + places;
  let scaled: bigint;
  if (shift >= 0) {
    scaled = digits * 10n ** BigInt(shift);
  } else {
    const divisor = 10n ** BigInt(-shift);
    scaled = digits / divisor;
    if ((digits % divisor) * 2n >= divisor) scaled += 1n;
  }

  const padded = scaled.toString().padStart(places + 1, "0");
  const wholePart = padded.slice(0, padded.length - places);
  const rounded = places > 0 ? `${wholePart}.${padded.slice(padded.length - places)}` : wholePart;
  return isNegative && scaled !== 0n ? `-${rounded}` : rounded;
}

// reads a gpa cell. empty cells return null (no value on the sheet).
export function readGpa(text: string, places: number): { ok: true; value: string | null } | { ok: false; reason: GpaProblem } {
  const cleaned = text.trim();
  if (cleaned === "") {
    return { ok: true, value: null };
  }
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(cleaned) || !Number.isFinite(Number(cleaned))) {
    return { ok: false, reason: "not-a-number" };
  }
  const value = Number(cleaned);
  if (value < lowestGpa || value > highestGpa) {
    return { ok: false, reason: "out-of-range" };
  }
  return { ok: true, value: roundDecimalText(cleaned, places) };
}
