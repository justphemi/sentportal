import { z } from "zod";
import { defineRoute } from "../define-route";

// students are department data: the app encrypts each student's details
// (reg number, name, email) as one value with the department key. the
// server stores ciphertext and a lookup hash of the reg number, which lets
// it refuse the same student twice without being able to read who it is.
//
// an advisor can only read and change their own class; the hod can do any.

const encryptedValue = z.string().min(1).max(4000);
const lookupHash = z.string().min(1).max(200);
// a class list is a few hundred students; this is plenty of room
const mostChangesAtOnce = 2000;

// one student as the server stores them
export const storedStudentSchema = z.object({
  id: z.string(),
  encryptedDetails: z.string(),
  updatedAt: z.string(),
});
export type StoredStudent = z.infer<typeof storedStudentSchema>;

// every student in one class
export const listStudents = defineRoute({
  path: "/students/list",
  access: "approved-device",
  input: z.object({ cohortId: z.string() }),
  output: z.object({ students: z.array(storedStudentSchema) }),
  failures: ["class-not-found", "not-your-class"],
});

// which of these reg numbers (as lookup hashes) already belong to a student
// in a different class, so the preview can say so before anything is saved
export const findRegNumbersElsewhere = defineRoute({
  path: "/students/find-elsewhere",
  access: "approved-device",
  input: z.object({ cohortId: z.string(), regNumberLookups: z.array(lookupHash).max(mostChangesAtOnce) }),
  output: z.object({ elsewhere: z.array(z.string()) }),
  failures: ["class-not-found", "not-your-class"],
});

// what each change records in the audit log, encrypted by the app with the
// reason given, and the student or their results before and after
export const auditActionSchema = z.enum([
  "student-added",
  "student-changed",
  "student-removed",
  "results-added",
  "results-changed",
  "course-changed",
]);
export type AuditAction = z.infer<typeof auditActionSchema>;

// saves the changes the advisor ticked after uploading a class list, all
// in one go: if any of them can't be saved, none are.
// every change must come with exactly one audit entry for that student.
// changes and removals carry the updatedAt the app saw, so a change saved
// from another computer in the meantime isn't silently overwritten.
export const saveClassListChanges = defineRoute({
  path: "/students/save-class-list",
  access: "approved-device",
  input: z.object({
    cohortId: z.string(),
    added: z
      .array(z.object({ studentId: z.uuid(), regNumberLookup: lookupHash, encryptedDetails: encryptedValue }))
      .max(mostChangesAtOnce),
    changed: z
      .array(z.object({ studentId: z.string(), encryptedDetails: encryptedValue, expectedUpdatedAt: z.string() }))
      .max(mostChangesAtOnce),
    removed: z.array(z.object({ studentId: z.string(), expectedUpdatedAt: z.string() })).max(mostChangesAtOnce),
    audit: z
      .array(z.object({ auditId: z.uuid(), studentId: z.string(), action: auditActionSchema, encryptedDetails: encryptedValue }))
      .max(mostChangesAtOnce * 3),
  }),
  output: z.object({ added: z.number().int(), changed: z.number().int(), removed: z.number().int() }),
  failures: [
    "class-not-found",
    "not-your-class",
    "nothing-to-save",
    "audit-does-not-match",
    "reg-number-taken",
    "student-not-found",
    "changed-elsewhere",
    "student-has-results",
  ],
});
