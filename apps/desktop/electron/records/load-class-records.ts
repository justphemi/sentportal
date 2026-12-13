import { courseTitleFor, fail, readSessionName, standingLabel, succeed, type Result, type SemesterResult } from "@sentportal/shared";
import type { ClassRow, SemesterView, StudentRecord } from "../bridge/bridge-types";
import { readStoredStudent } from "../class-list/student-encryption";
import type { SavedStudent } from "../class-list/compare-class-lists";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { readStoredResult } from "../result-sheet/result-encryption";
import type { SavedCourse } from "./load-courses";
import { semesterOrder } from "./sort-semesters";

// a class's students as saved, with each student's saved records, for edits
export type ClassRecords = {
  readonly records: StudentRecord[];
  readonly students: Map<string, SavedStudent>;
  // by student id, then by "session|semester"
  readonly results: Map<string, Map<string, { recordId: string; result: SemesterResult; updatedAt: string }>>;
};

// the title of a course in a session, from the course list
function titleOf(courses: ReadonlyMap<string, SavedCourse>, code: string, session: string): string | null {
  const course = courses.get(code);
  const sessionName = readSessionName(session);
  return course && sessionName ? courseTitleFor(course.details, sessionName) : null;
}

// every student of a class with all their results, decrypted here
export async function loadClassRecords(row: ClassRow, courses: ReadonlyMap<string, SavedCourse>): Promise<Result<ClassRecords, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  const [studentsReply, resultsReply] = await Promise.all([
    callApi("listStudents", { cohortId: row.id }),
    callApi("listClassResults", { cohortId: row.id }),
  ]);
  if (!studentsReply.ok) return studentsReply;
  if (!resultsReply.ok) return resultsReply;

  const results: ClassRecords["results"] = new Map();
  for (const stored of resultsReply.value.records) {
    const record = readStoredResult(unlocked.locker, stored);
    if (!record) return fail("unreadable-result");
    const forStudent = results.get(record.studentId) ?? new Map();
    forStudent.set(`${record.result.session}|${record.result.semester}`, record);
    results.set(record.studentId, forStudent);
  }

  const students = new Map<string, SavedStudent>();
  const records: StudentRecord[] = [];
  for (const stored of studentsReply.value.students) {
    const student = readStoredStudent(unlocked.locker, stored);
    if (!student) return fail("unreadable-student");
    students.set(student.id, student);
    const semesters = [...(results.get(student.id)?.values() ?? [])]
      .map(
        ({ recordId, result }): SemesterView => ({
          recordId,
          session: result.session,
          semester: result.semester,
          level: result.level,
          previousGpa: result.previousGpa,
          gpa: result.gpa,
          cgpa: result.cgpa,
          courses: result.courses.map((course) => ({ ...course, title: titleOf(courses, course.code, result.session) })),
        }),
      )
      .sort(semesterOrder);
    records.push({
      studentId: student.id,
      cohortId: row.id,
      entrySession: row.entrySession ?? "Unreadable",
      standing: row.standing ? standingLabel(row.standing) : "",
      regNumber: student.regNumber,
      name: student.name,
      email: student.email,
      semesters,
    });
  }
  records.sort((one, two) => one.regNumber.localeCompare(two.regNumber, "en", { numeric: true }));
  return succeed({ records, students, results });
}
