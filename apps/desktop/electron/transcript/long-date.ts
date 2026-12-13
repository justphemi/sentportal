// a date the way it is written on a transcript, e.g. "13 December 2026"
export function longDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
