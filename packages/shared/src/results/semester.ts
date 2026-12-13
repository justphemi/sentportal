import { z } from "zod";
import type { SessionName } from "../cohorts/session-name";

// the two semesters of a session
export const semesterSchema = z.enum(["first", "second"]);
export type Semester = z.infer<typeof semesterSchema>;

export const semesterLabels: Record<Semester, string> = {
  first: "First semester",
  second: "Second semester",
};

// the text a semester's lookup hash is made from, e.g. "2024/2025|first".
// results for the same student and semester share it, so the server can
// refuse a second record for that semester without knowing which it is.
export function semesterKey(session: SessionName, semester: Semester): string {
  return `${session}|${semester}`;
}
