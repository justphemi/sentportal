import type { RegNumber } from "@sentportal/shared";
import type { ListedStudent } from "./read-class-list";

// a student as saved in sentportal
export type SavedStudent = {
  readonly id: string;
  readonly regNumber: RegNumber;
  readonly name: string;
  readonly email: string | null;
  // used to notice a change saved from another computer in the meantime
  readonly updatedAt: string;
};

export type ChangedStudent = {
  readonly saved: SavedStudent;
  readonly listed: ListedStudent;
  // what the new list would change
  readonly name: { readonly from: string; readonly to: string } | null;
  readonly email: { readonly from: string | null; readonly to: string | null } | null;
};

export type ClassListComparison = {
  // in the file, not saved
  readonly added: readonly ListedStudent[];
  // saved, but the file has a different name or email
  readonly changed: readonly ChangedStudent[];
  // saved, not in the file. never removed unless the advisor ticks them.
  readonly missing: readonly SavedStudent[];
  readonly unchanged: number;
};

// compares a class list with what is saved, matching students by reg number.
// if the file has no email column, saved emails are left alone rather than
// counted as removed.
export function compareClassLists(
  saved: readonly SavedStudent[],
  listed: readonly ListedStudent[],
  fileHasEmails: boolean,
): ClassListComparison {
  const savedByRegNumber = new Map(saved.map((student) => [student.regNumber, student]));
  const listedRegNumbers = new Set(listed.map((student) => student.regNumber));

  const added: ListedStudent[] = [];
  const changed: ChangedStudent[] = [];
  let unchanged = 0;

  for (const student of listed) {
    const before = savedByRegNumber.get(student.regNumber);
    if (!before) {
      added.push(student);
      continue;
    }
    const name = before.name !== student.name ? { from: before.name, to: student.name } : null;
    const emailCanChange = fileHasEmails && !student.emailWasUnreadable;
    const email = emailCanChange && before.email !== student.email ? { from: before.email, to: student.email } : null;
    if (name || email) {
      changed.push({ saved: before, listed: student, name, email });
    } else {
      unchanged += 1;
    }
  }

  const missing = saved.filter((student) => !listedRegNumbers.has(student.regNumber));
  return { added, changed, missing, unchanged };
}
