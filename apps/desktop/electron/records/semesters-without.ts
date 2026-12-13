import { readSessionName, sessionsStudied, type Semester } from "@sentportal/shared";
import type { ClassRow, StudentRecord } from "../bridge/bridge-types";

// the semesters a student's class has studied up to now that the student
// has no results for, latest first
export function findSemestersWithout(
  row: ClassRow,
  currentSession: string | null,
  record: StudentRecord,
): { session: string; semester: Semester; level: number }[] {
  const sessionName = currentSession ? readSessionName(currentSession) : null;
  const studied = row.entrySession && sessionName ? sessionsStudied(row.entrySession, sessionName) : [];
  const has = new Set(record.semesters.map((each) => `${each.session}|${each.semester}`));
  return studied
    .flatMap(({ session, level }) => (["second", "first"] as const).map((semester) => ({ session, semester, level })))
    .filter((each) => !has.has(`${each.session}|${each.semester}`));
}
