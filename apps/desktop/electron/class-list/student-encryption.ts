import { randomUUID } from "node:crypto";
import { makeLookupHash, type DataLocker, type DepartmentKey, type EncryptedValue } from "@sentportal/crypto";
import {
  cleanRegNumber,
  studentDetailsSchema,
  type AuditAction,
  type StoredStudent,
  type ResultAuditDetails,
  type StudentAuditDetails,
  type StudentDetails,
} from "@sentportal/shared";
import type { SavedStudent } from "./compare-class-lists";

// encrypting and reading students and their audit entries, here in the
// app with the department key. each value only opens in its own row.

function detailsLocation(studentId: string) {
  return { table: "students", rowId: studentId, field: "details" };
}

export function auditLocation(auditId: string) {
  return { table: "audit_log", rowId: auditId, field: "details" };
}

// a saved student, decrypted. null if it can't be read, which would mean
// the row was changed outside the app.
export function readStoredStudent(locker: DataLocker, stored: StoredStudent): SavedStudent | null {
  const details = locker.decryptJson(studentDetailsSchema, stored.encryptedDetails as EncryptedValue, detailsLocation(stored.id));
  if (!details.ok) {
    return null;
  }
  const regNumber = cleanRegNumber(details.value.regNumber);
  if (!regNumber.ok) {
    return null;
  }
  return { id: stored.id, regNumber: regNumber.value, name: details.value.name, email: details.value.email, updatedAt: stored.updatedAt };
}

// a new student ready to send: a fresh id, the reg number's lookup hash,
// and the encrypted details
export function encryptNewStudent(departmentKey: DepartmentKey, locker: DataLocker, details: StudentDetails) {
  const studentId = randomUUID();
  return {
    studentId,
    regNumberLookup: makeLookupHash(departmentKey, "reg-number", details.regNumber),
    encryptedDetails: locker.encryptJson(details, detailsLocation(studentId)),
  };
}

// new details for a student who is already saved
export function encryptStudentDetails(locker: DataLocker, studentId: string, details: StudentDetails): string {
  return locker.encryptJson(details, detailsLocation(studentId));
}

// the lookup hash of a reg number, to ask the server about it without saying it
export function regNumberLookup(departmentKey: DepartmentKey, regNumber: string): string {
  return makeLookupHash(departmentKey, "reg-number", regNumber);
}

// one audit entry: what changed, from what, to what, and why. used for
// changes to students and to their results.
export function encryptAuditEntry(
  locker: DataLocker,
  studentId: string,
  action: AuditAction,
  details: StudentAuditDetails | ResultAuditDetails,
) {
  const auditId = randomUUID();
  return { auditId, studentId, action, encryptedDetails: locker.encryptJson(details, auditLocation(auditId)) };
}
