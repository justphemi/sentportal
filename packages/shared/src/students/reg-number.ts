import type { Branded } from "../branded";

// a student's registration number, the student's id everywhere in sentportal.
// stored cleaned: uppercase, no spaces.
export type RegNumber = Branded<string, "RegNumber">;

// why a typed reg number was refused
export type RegNumberProblem = "empty" | "not-a-reg-number" | "scientific-notation";

// cleans a reg number as it appears in a sheet or is typed.
// " sen/2022/001 " and "SEN / 2022 / 001" both become "SEN/2022/001".
// a reg number is letters, digits, "/", "-" and ".", with at least four
// digits in it. excel sometimes shows long numbers as "2.0201E+10", which
// has lost digits, so that is refused with its own reason.
export function cleanRegNumber(typed: string): { ok: true; value: RegNumber } | { ok: false; reason: RegNumberProblem } {
  const cleaned = typed.replace(/\s+/g, "").toUpperCase();
  if (cleaned === "") {
    return { ok: false, reason: "empty" };
  }
  if (/^\d+(\.\d+)?E\+\d+$/.test(cleaned)) {
    return { ok: false, reason: "scientific-notation" };
  }
  const digitCount = cleaned.replace(/\D/g, "").length;
  if (!/^[A-Z0-9/.-]{4,30}$/.test(cleaned) || digitCount < 4) {
    return { ok: false, reason: "not-a-reg-number" };
  }
  return { ok: true, value: cleaned as RegNumber };
}
