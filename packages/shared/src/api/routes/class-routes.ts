import { z } from "zod";
import { defineRoute } from "../define-route";

// a class (cohort) is the set of students who entered in one session.
//
// the entry session and the current session are department data, so the
// app encrypts them with the department key before sending them. the
// server only ever sees ciphertext and a lookup hash, which is enough for
// it to stop the same class being added twice.
//
// the app makes each new class's id itself, because the encryption ties the
// entry session to that id: the value only decrypts in that row.

// a new class, as the app sends it
export const newCohortSchema = z.object({
  cohortId: z.uuid(),
  entrySessionLookup: z.string().min(1).max(200),
  encryptedEntrySession: z.string().min(1).max(1000),
});
export type NewCohort = z.infer<typeof newCohortSchema>;

// one class, as the server stores it
export const storedCohortSchema = z.object({
  id: z.string(),
  encryptedEntrySession: z.string(),
  advisorId: z.string().nullable(),
  advisorName: z.string().nullable(),
  addedAt: z.string(),
});
export type StoredCohort = z.infer<typeof storedCohortSchema>;

// the current session and the classes this person can see: every class
// for the hod, only their own class for an advisor.
// the session version goes up by one every time the current session
// changes, so two changes made at once can't both win.
export const listClasses = defineRoute({
  path: "/classes/list",
  access: "approved-device",
  input: z.object({}),
  output: z.object({
    encryptedCurrentSession: z.string().nullable(),
    sessionVersion: z.number().int(),
    cohorts: z.array(storedCohortSchema),
  }),
  failures: [],
});

// adds a class
export const addClass = defineRoute({
  path: "/classes/add",
  access: "hod-only",
  input: newCohortSchema,
  output: z.object({ cohortId: z.string() }),
  failures: ["class-exists"],
});

// removes a class that was added by mistake. a class with students can't
// be removed, so no student's records are ever lost this way.
export const removeClass = defineRoute({
  path: "/classes/remove",
  access: "hod-only",
  input: z.object({ cohortId: z.string() }),
  output: z.object({ removed: z.literal(true) }),
  failures: ["class-not-found", "class-has-students"],
});

// gives a class to an advisor, or takes it away with a null advisor.
// a class has one advisor and an advisor has one class, so this replaces
// whoever had the class before, and moves the advisor off their old class.
export const assignAdvisor = defineRoute({
  path: "/classes/assign-advisor",
  access: "hod-only",
  input: z.object({ cohortId: z.string(), advisorId: z.string().nullable() }),
  output: z.object({ assigned: z.literal(true) }),
  failures: ["class-not-found", "advisor-not-found", "advisor-deactivated"],
});

// sets or corrects the current session, without adding any class
export const setCurrentSession = defineRoute({
  path: "/classes/set-current-session",
  access: "hod-only",
  input: z.object({
    encryptedCurrentSession: z.string().min(1).max(1000),
    expectedSessionVersion: z.number().int(),
  }),
  output: z.object({ sessionVersion: z.number().int() }),
  failures: ["changed-elsewhere"],
});

// moves the department to the next session. every class moves up a level
// (that is worked out in the app), and the new 100 level class is added in
// the same step, unless it already exists.
export const advanceSession = defineRoute({
  path: "/classes/advance-session",
  access: "hod-only",
  input: z.object({
    encryptedCurrentSession: z.string().min(1).max(1000),
    expectedSessionVersion: z.number().int(),
    newCohort: newCohortSchema,
  }),
  output: z.object({ sessionVersion: z.number().int() }),
  failures: ["changed-elsewhere", "session-not-set"],
});
