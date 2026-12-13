import { startYearOf, type SessionName } from "../cohorts/session-name";
import type { CourseDetails } from "./course-details";

// gives a course a title from a session onwards. it replaces any title
// that started in that session or later, and leaves earlier sessions with
// the title they had, so older transcripts don't change unless the person
// chooses an earlier session.
export function setCourseTitle(course: CourseDetails, title: string, fromSession: SessionName): CourseDetails {
  const from = startYearOf(fromSession);
  const earlier = course.titles.filter((entry) => Number(entry.fromSession.slice(0, 4)) < from);
  return { ...course, titles: [...earlier, { title: title.trim(), fromSession }] };
}
