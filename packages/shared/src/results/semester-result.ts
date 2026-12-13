import { z } from "zod";
import { semesterSchema } from "./semester";

// one course result as the sheet shows it
export const courseResultSchema = z.object({
  code: z.string(),
  grade: z.enum(["A", "B", "C", "D", "E", "F"]),
});
export type CourseResult = z.infer<typeof courseResultSchema>;

// one student's results for one semester, exactly as the sheet has them.
// nothing here is calculated by sentportal. gpa values are text, so
// "3.50" stays "3.50". a value the sheet didn't have is null.
// stored as one value encrypted with the department key.
export const semesterResultSchema = z.object({
  session: z.string(),
  semester: semesterSchema,
  // the level the class was at in that session, e.g. 300
  level: z.number().int(),
  previousGpa: z.string().nullable(),
  gpa: z.string().nullable(),
  cgpa: z.string().nullable(),
  // in the order the sheet lists them
  courses: z.array(courseResultSchema),
});
export type SemesterResult = z.infer<typeof semesterResultSchema>;

// what one audit entry about a semester's results says
export const resultAuditDetailsSchema = z.object({
  source: z.enum(["upload", "hand"]),
  reason: z.string(),
  // null when the record was first added
  before: semesterResultSchema.nullable(),
  after: semesterResultSchema,
});
export type ResultAuditDetails = z.infer<typeof resultAuditDetailsSchema>;
