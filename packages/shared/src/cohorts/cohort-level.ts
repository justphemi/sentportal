import { startYearOf, type SessionName } from "./session-name";

// the software engineering degree runs for five years: 100 to 500 level
export const programmeYears = 5;

export type Level = 100 | 200 | 300 | 400 | 500;

// where a cohort is in the current session. the level is never stored:
// it is worked out from the cohort's entry session and the current session,
// so advancing the session moves every cohort at once.
export type CohortStanding =
  | { readonly kind: "level"; readonly level: Level }
  | { readonly kind: "graduated" }
  // the cohort's entry session is after the current session. it happens if
  // a class is added early or the current session was corrected backwards.
  | { readonly kind: "not-started" };

// the level of a cohort that entered in `entrySession`, in `currentSession`
export function standingOf(entrySession: SessionName, currentSession: SessionName): CohortStanding {
  const yearsIn = startYearOf(currentSession) - startYearOf(entrySession);
  if (yearsIn < 0) {
    return { kind: "not-started" };
  }
  if (yearsIn >= programmeYears) {
    return { kind: "graduated" };
  }
  return { kind: "level", level: ((yearsIn + 1) * 100) as Level };
}

// how a standing is shown on screen
export function standingLabel(standing: CohortStanding): string {
  switch (standing.kind) {
    case "level":
      return `${standing.level} level`;
    case "graduated":
      return "Graduated";
    case "not-started":
      return "Not started";
  }
}
