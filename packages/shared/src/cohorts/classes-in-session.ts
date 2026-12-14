import { programmeYears } from "./cohort-level";
import { sessionStartingIn, startYearOf, type SessionName } from "./session-name";

// the entry sessions of the five classes studying in a session, from 100
// level (entered this session) to 500 level (entered four sessions ago).
// these classes always exist; nobody has to add them.
export function classesInSession(currentSession: SessionName): SessionName[] {
  const start = startYearOf(currentSession);
  return Array.from({ length: programmeYears }, (_, yearsIn) => sessionStartingIn(start - yearsIn));
}
