import type { DataLocker, EncryptedValue } from "@sentportal/crypto";
import {
  courseAuditDetailsSchema,
  resultAuditDetailsSchema,
  semesterLabels,
  studentAuditDetailsSchema,
  type AuditEntry,
  type CourseDetails,
  type SemesterResult,
  type StudentDetails,
} from "@sentportal/shared";
import type { HistoryLine } from "../bridge/bridge-types";
import { auditLocation } from "../class-list/student-encryption";
import { differencesBetween } from "../result-sheet/compare-results";

type Change = HistoryLine["changes"][number];

const semesterName = (result: SemesterResult) => `${result.session} ${semesterLabels[result.semester].toLowerCase()}`;
const studentLabel = (details: StudentDetails) => `${details.regNumber} ${details.name}`;

function studentChanges(before: StudentDetails | null, after: StudentDetails | null): Change[] {
  const changes: Change[] = [];
  if (before?.name !== after?.name) changes.push({ what: "Name", from: before?.name ?? null, to: after?.name ?? null });
  if (before?.email !== after?.email) changes.push({ what: "Email", from: before?.email ?? null, to: after?.email ?? null });
  return changes;
}

const titlesText = (course: CourseDetails) =>
  course.titles.length === 0 ? null : course.titles.map((entry) => `${entry.title} from ${entry.fromSession}`).join("; ");

// one audit entry, decrypted and put into words. labels gives a name to
// student ids that the entry itself doesn't name (results entries).
// null if the entry can't be read.
export function describeAuditEntry(locker: DataLocker, entry: AuditEntry, labels: ReadonlyMap<string, string>): HistoryLine | null {
  const location = auditLocation(entry.auditId);
  const encrypted = entry.encryptedDetails as EncryptedValue;
  const base = { auditId: entry.auditId, happenedAt: entry.happenedAt, byName: entry.byName, studentId: entry.studentId };

  switch (entry.action) {
    case "student-added":
    case "student-changed":
    case "student-removed": {
      const read = locker.decryptJson(studentAuditDetailsSchema, encrypted, location);
      if (!read.ok) return null;
      const { before, after, source, reason } = read.value;
      const what = { "student-added": "Added to the class list", "student-changed": "Student details changed", "student-removed": "Removed from the class list" }[
        entry.action
      ];
      const someone = after ?? before;
      return { ...base, what, source, reason, about: someone ? studentLabel(someone) : "", changes: studentChanges(before, after) };
    }
    case "results-added":
    case "results-changed": {
      const read = locker.decryptJson(resultAuditDetailsSchema, encrypted, location);
      if (!read.ok) return null;
      const { before, after, source, reason } = read.value;
      return {
        ...base,
        what: `${before ? "Results changed" : "Results added"}, ${semesterName(after)}`,
        source,
        reason,
        about: (entry.studentId && labels.get(entry.studentId)) || "A removed student",
        changes: before ? differencesBetween(before, after) : [],
      };
    }
    case "course-changed": {
      const read = locker.decryptJson(courseAuditDetailsSchema, encrypted, location);
      if (!read.ok) return null;
      const { before, after, reason } = read.value;
      return {
        ...base,
        what: "Course titles changed",
        source: "hand",
        reason,
        about: after.code,
        changes: [{ what: "Titles", from: titlesText(before), to: titlesText(after) }],
      };
    }
  }
}
