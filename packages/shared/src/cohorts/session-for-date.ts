import { sessionStartingIn, type SessionName } from "./session-name";

// a first guess at the current session from the date: a new session is
// taken to start in september. the hod can correct it, since sessions
// don't always start on time.
export function sessionForDate(date: Date): SessionName {
  const year = date.getFullYear();
  return sessionStartingIn(date.getMonth() >= 8 ? year : year - 1);
}
