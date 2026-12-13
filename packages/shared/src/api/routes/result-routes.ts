import { z } from "zod";
import { defineRoute } from "../define-route";
import { auditActionSchema } from "./student-routes";

// results are department data: the app encrypts each student's results for
// one semester (grades, gpa, cgpa) as one value with the department key.
// the server knows which student and which class a record belongs to, and
// a lookup hash of its session and semester, but not what it says.
//
// an advisor can only read and change their own class; the hod can do any.

const encryptedValue = z.string().min(1).max(20_000);
const lookupHash = z.string().min(1).max(200);
// a class is a few hundred students
const mostRecordsAtOnce = 2000;
// a semester has a few dozen courses at most
const mostCoursesAtOnce = 200;

// one student's results for one semester, as the server stores them
export const storedResultSchema = z.object({
  recordId: z.string(),
  studentId: z.string(),
  encryptedResult: z.string(),
  updatedAt: z.string(),
});
export type StoredResult = z.infer<typeof storedResultSchema>;

// every saved result of one class for one semester, and the sheet layout
// the class confirmed last time (null before the first upload)
export const listSemesterResults = defineRoute({
  path: "/results/list",
  access: "approved-device",
  input: z.object({ cohortId: z.string(), semesterLookup: lookupHash }),
  output: z.object({ records: z.array(storedResultSchema), encryptedLayout: z.string().nullable() }),
  failures: ["class-not-found", "not-your-class"],
});

// every saved result of one class, every semester. each record says which
// semester it is inside its encrypted value.
export const listClassResults = defineRoute({
  path: "/results/list-class",
  access: "approved-device",
  input: z.object({ cohortId: z.string() }),
  output: z.object({ records: z.array(storedResultSchema) }),
  failures: ["class-not-found", "not-your-class"],
});

// saves the results the advisor ticked after uploading a result sheet, all
// in one go: if any can't be saved, none are.
// - each added or changed record comes with exactly one audit entry.
// - changes carry the updatedAt the app saw, so a change saved from another
//   computer in the meantime isn't silently overwritten.
// - courses are the sheet's course codes; ones already in the course list
//   are left as they are.
// - the layout is the one the advisor confirmed, remembered for next time.
//   it is null for an edit by hand, which leaves the remembered one alone.
export const saveSemesterResults = defineRoute({
  path: "/results/save",
  access: "approved-device",
  input: z.object({
    cohortId: z.string(),
    semesterLookup: lookupHash,
    added: z.array(z.object({ recordId: z.uuid(), studentId: z.string(), encryptedResult: encryptedValue })).max(mostRecordsAtOnce),
    changed: z
      .array(z.object({ recordId: z.string(), studentId: z.string(), encryptedResult: encryptedValue, expectedUpdatedAt: z.string() }))
      .max(mostRecordsAtOnce),
    courses: z.array(z.object({ courseId: z.uuid(), codeLookup: lookupHash, encryptedDetails: encryptedValue })).max(mostCoursesAtOnce),
    encryptedLayout: encryptedValue.nullable(),
    audit: z
      .array(z.object({ auditId: z.uuid(), studentId: z.string(), action: auditActionSchema, encryptedDetails: encryptedValue }))
      .max(mostRecordsAtOnce * 2),
  }),
  output: z.object({ added: z.number().int(), changed: z.number().int() }),
  failures: [
    "class-not-found",
    "not-your-class",
    "nothing-to-save",
    "audit-does-not-match",
    "student-not-found",
    "results-already-saved",
    "record-not-found",
    "changed-elsewhere",
  ],
});

// what a column of a result sheet holds, as the ai reads it from the titles
export const sheetColumnRoleSchema = z.enum(["reg-number", "name", "previous-gpa", "gpa", "cgpa", "course", "other"]);
export type SheetColumnRole = z.infer<typeof sheetColumnRoleSchema>;

export const sheetColumnGuessSchema = z.object({
  // the column's letter, e.g. "C"
  column: z.string().regex(/^[A-Z]{1,3}$/),
  role: sheetColumnRoleSchema,
  // the course code, only for course columns
  courseCode: z.string().max(20).nullable(),
});
export type SheetColumnGuess = z.infer<typeof sheetColumnGuessSchema>;

// asks the ai which column holds what, from the sheet's title rows only.
// the app sends only rows above the first student, so no student's details
// are in them. the answer is a suggestion the advisor checks.
export const findSheetLayoutWithAi = defineRoute({
  path: "/results/find-layout",
  access: "approved-device",
  input: z.object({ titleRows: z.string().min(1).max(6000) }),
  output: z.object({ columns: z.array(sheetColumnGuessSchema).max(200) }),
  failures: ["ai-not-set-up", "ai-unavailable"],
});
