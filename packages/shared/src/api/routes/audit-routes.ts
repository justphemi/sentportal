import { z } from "zod";
import { defineRoute } from "../define-route";
import { auditActionSchema } from "./student-routes";

// the audit log: every change to department data, with its reason. the
// server returns who made each change and when; what changed and why are
// encrypted, and the app reads them.

export const auditEntrySchema = z.object({
  auditId: z.string(),
  action: auditActionSchema,
  studentId: z.string().nullable(),
  courseId: z.string().nullable(),
  happenedAt: z.string(),
  // the name of the person who made the change
  byName: z.string(),
  encryptedDetails: z.string(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

// newest first, at most this many at once
export const mostAuditEntries = 5000;

// a class's changes (or one student's), or the course list's changes.
// an advisor sees only their own class; the course list is everyone's.
export const listAuditEntries = defineRoute({
  path: "/audit/list",
  access: "approved-device",
  input: z.object({
    scope: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("class"), cohortId: z.string(), studentId: z.string().nullable() }),
      z.object({ kind: z.literal("courses") }),
    ]),
  }),
  output: z.object({ entries: z.array(auditEntrySchema) }),
  failures: ["class-not-found", "not-your-class"],
});
