import { randomUUID } from "node:crypto";
import { makeLookupHash, type DataLocker, type DepartmentKey, type EncryptedValue } from "@sentportal/crypto";
import { readSessionName, type NewCohort, type SessionName } from "@sentportal/shared";

// encrypting and reading the two session values the hod's admin work uses:
// each class's entry session, and the department's current session.
// both are encrypted here, in the app, with the department key, so the
// server never learns which years the department's classes are from.

// where a class's entry session lives: only that class's row can open it
function entrySessionLocation(cohortId: string) {
  return { table: "cohorts", rowId: cohortId, field: "entry-session" };
}

// there is only one department row
const currentSessionLocation = { table: "department", rowId: "1", field: "current-session" };

// a new class, ready to send: a fresh id, the encrypted entry session, and
// a lookup hash so the server can refuse the same class twice
export function encryptNewClass(departmentKey: DepartmentKey, locker: DataLocker, entrySession: SessionName): NewCohort {
  const cohortId = randomUUID();
  return {
    cohortId,
    entrySessionLookup: makeLookupHash(departmentKey, "entry-session", entrySession),
    encryptedEntrySession: locker.encryptText(entrySession, entrySessionLocation(cohortId)),
  };
}

// a class's entry session, or null if it can't be read. that would mean
// the row was changed outside the app, so it is shown as unreadable.
export function readEntrySession(locker: DataLocker, cohortId: string, stored: string): SessionName | null {
  const decrypted = locker.decryptText(stored as EncryptedValue, entrySessionLocation(cohortId));
  return decrypted.ok ? readSessionName(decrypted.value) : null;
}

export function encryptCurrentSession(locker: DataLocker, session: SessionName): string {
  return locker.encryptText(session, currentSessionLocation);
}

// the current session, or null if none is set or it can't be read
export function readCurrentSession(locker: DataLocker, stored: string | null): SessionName | null {
  if (stored === null) {
    return null;
  }
  const decrypted = locker.decryptText(stored as EncryptedValue, currentSessionLocation);
  return decrypted.ok ? readSessionName(decrypted.value) : null;
}
