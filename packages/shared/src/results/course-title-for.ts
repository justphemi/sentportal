import { startYearOf, type SessionName } from "../cohorts/session-name";
import type { CourseDetails } from "./course-details";

// the title a course had in a session: the latest title that starts on or
// before it. null if it had none yet.
export function courseTitleFor(course: Pick<CourseDetails, "titles">, session: SessionName): string | null {
  let found: { title: string; year: number } | null = null;
  for (const entry of course.titles) {
    const year = Number(entry.fromSession.slice(0, 4));
    if (year <= startYearOf(session) && (!found || year >= found.year)) {
      found = { title: entry.title, year };
    }
  }
  return found?.title ?? null;
}
