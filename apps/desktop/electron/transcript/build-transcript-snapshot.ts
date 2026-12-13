import type { TranscriptSnapshot } from "@sentportal/shared";
import type { StudentRecord } from "../bridge/bridge-types";

// freezes a student's record as a transcript is made: every semester in
// order with each course's title for that session, and the final cgpa
// exactly as saved. nothing is worked out.
export function buildTranscriptSnapshot(record: StudentRecord, madeInSession: string | null): TranscriptSnapshot {
  const semesters = record.semesters.map((semester) => ({
    session: semester.session,
    semester: semester.semester,
    level: semester.level,
    previousGpa: semester.previousGpa,
    gpa: semester.gpa,
    cgpa: semester.cgpa,
    courses: semester.courses.map((course) => ({ code: course.code, title: course.title, grade: course.grade })),
  }));
  return {
    regNumber: record.regNumber,
    name: record.name,
    entrySession: record.entrySession,
    standing: record.standing,
    madeInSession,
    semesters,
    finalCgpa: [...semesters].reverse().find((semester) => semester.cgpa !== null)?.cgpa ?? null,
  };
}
