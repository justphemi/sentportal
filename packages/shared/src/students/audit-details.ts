import { z } from "zod";
import { studentDetailsSchema } from "./student-details";

// what one audit entry about a student says. it is encrypted with the
// department key, so only approved computers can read who changed what.
export const studentAuditDetailsSchema = z.object({
  // "upload" for changes picked from an uploaded list, "hand" for edits
  source: z.enum(["upload", "hand"]),
  reason: z.string(),
  // null when the student was added (before) or removed (after)
  before: studentDetailsSchema.nullable(),
  after: studentDetailsSchema.nullable(),
});
export type StudentAuditDetails = z.infer<typeof studentAuditDetailsSchema>;
