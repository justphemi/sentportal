import { programmeYears, type Level } from "./cohort-level";
import { sessionStartingIn, startYearOf, type SessionName } from "./session-name";

export type StudiedSession = { readonly session: SessionName; readonly level: Level };

// every session a class has studied in up to the current one, with the
// level it was at, latest first. a class that has graduated stops at 500.
export function sessionsStudied(entrySession: SessionName, currentSession: SessionName): StudiedSession[] {
  const yearsIn = Math.min(startYearOf(currentSession) - startYearOf(entrySession), programmeYears - 1);
  const sessions: StudiedSession[] = [];
  for (let year = yearsIn; year >= 0; year -= 1) {
    sessions.push({ session: sessionStartingIn(startYearOf(entrySession) + year), level: ((year + 1) * 100) as Level });
  }
  return sessions;
}
