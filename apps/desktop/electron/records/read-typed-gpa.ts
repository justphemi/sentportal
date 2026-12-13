import { readGpa } from "@sentportal/shared";

// a gpa typed by hand: empty means none, otherwise a number from 0 to 5.
// it keeps the decimal places as typed, so "3.5" stays "3.5" and "3.50"
// stays "3.50". null if it isn't a gpa.
export function readTypedGpa(typed: string): { value: string | null } | null {
  const text = typed.trim();
  const places = Math.min((text.split(".")[1] ?? "").length, 4);
  const read = readGpa(text, places);
  return read.ok ? { value: read.value } : null;
}
