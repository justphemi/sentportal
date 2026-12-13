import { randomUUID } from "node:crypto";
import { makeLookupHash, type DataLocker, type DepartmentKey, type EncryptedValue } from "@sentportal/crypto";
import {
  courseDetailsSchema,
  semesterKey,
  semesterResultSchema,
  type CourseDetails,
  type Semester,
  type SemesterResult,
  type SessionName,
  type StoredCourse,
  type StoredResult,
} from "@sentportal/shared";
import type { SavedRecord } from "./compare-results";
import type { RememberedLayout } from "./result-sheet-layout";
import { rememberedLayoutSchema } from "./remembered-layout";

// encrypting and reading results, courses and layouts, here in the app with
// the department key. each value only opens in its own row.

const resultLocation = (recordId: string) => ({ table: "semester_results", rowId: recordId, field: "result" });
const courseLocation = (courseId: string) => ({ table: "courses", rowId: courseId, field: "details" });
const layoutLocation = (cohortId: string) => ({ table: "sheet_layouts", rowId: cohortId, field: "layout" });

// the lookup hash of a semester, to ask the server for it without saying which
export function semesterLookup(departmentKey: DepartmentKey, session: SessionName, semester: Semester): string {
  return makeLookupHash(departmentKey, "semester", semesterKey(session, semester));
}

// a saved record, decrypted. null if it can't be read.
export function readStoredResult(locker: DataLocker, stored: StoredResult): (SavedRecord & { studentId: string }) | null {
  const result = locker.decryptJson(semesterResultSchema, stored.encryptedResult as EncryptedValue, resultLocation(stored.recordId));
  return result.ok ? { recordId: stored.recordId, studentId: stored.studentId, result: result.value, updatedAt: stored.updatedAt } : null;
}

export function encryptResult(locker: DataLocker, recordId: string, result: SemesterResult): string {
  return locker.encryptJson(result, resultLocation(recordId));
}

// a course code for the course list: a fresh id, the code's lookup hash,
// and the encrypted details
export function encryptCourse(departmentKey: DepartmentKey, locker: DataLocker, details: CourseDetails) {
  const courseId = randomUUID();
  return {
    courseId,
    codeLookup: makeLookupHash(departmentKey, "course-code", details.code),
    encryptedDetails: locker.encryptJson(details, courseLocation(courseId)),
  };
}

// a saved course, decrypted. null if it can't be read.
export function readStoredCourse(locker: DataLocker, stored: StoredCourse): { courseId: string; details: CourseDetails; updatedAt: string } | null {
  const details = locker.decryptJson(courseDetailsSchema, stored.encryptedDetails as EncryptedValue, courseLocation(stored.courseId));
  return details.ok ? { courseId: stored.courseId, details: details.value, updatedAt: stored.updatedAt } : null;
}

// new details for a course that is already saved
export function encryptCourseDetails(locker: DataLocker, courseId: string, details: CourseDetails): string {
  return locker.encryptJson(details, courseLocation(courseId));
}

export function encryptLayout(locker: DataLocker, cohortId: string, layout: RememberedLayout): string {
  return locker.encryptJson(layout, layoutLocation(cohortId));
}

// a class's remembered layout. null if there is none or it can't be read;
// either way the layout is found again from the sheet.
export function readLayout(locker: DataLocker, cohortId: string, encrypted: string | null): RememberedLayout | null {
  if (!encrypted) return null;
  const layout = locker.decryptJson(rememberedLayoutSchema, encrypted as EncryptedValue, layoutLocation(cohortId));
  return layout.ok ? layout.value : null;
}
