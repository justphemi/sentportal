import type { Branded } from "../branded";

// an academic session, always written "2024/2025": a start year, a slash,
// and the year after it
export type SessionName = Branded<string, "SessionName">;

// the earliest and latest start years we accept. this stops typos like
// "202/2023" or "3024/3025" without getting in anyone's way.
const earliestStartYear = 1980;
const latestStartYear = 2200;

// reads a session typed by a person. accepts "2024/2025", "2024 / 2025",
// "2024-2025" and the short "2024/25". returns null for anything else,
// including a second year that doesn't follow the first.
export function readSessionName(typed: string): SessionName | null {
  const match = typed.trim().match(/^(\d{4})\s*[/-]\s*(\d{2}|\d{4})$/);
  if (!match?.[1] || !match[2]) {
    return null;
  }

  const startYear = Number(match[1]);
  const endText = match[2];
  // "2024/25" only gives the last two digits of the end year, so compare those
  const followsOn =
    endText.length === 2 ? Number(endText) === (startYear + 1) % 100 : Number(endText) === startYear + 1;
  if (!followsOn || startYear < earliestStartYear || startYear > latestStartYear) {
    return null;
  }
  return sessionStartingIn(startYear);
}

// the session that starts in the given year
export function sessionStartingIn(startYear: number): SessionName {
  return `${startYear}/${startYear + 1}` as SessionName;
}

// the year a session starts in: 2024 for "2024/2025"
export function startYearOf(session: SessionName): number {
  return Number(session.slice(0, 4));
}

// the session after this one
export function sessionAfter(session: SessionName): SessionName {
  return sessionStartingIn(startYearOf(session) + 1);
}
