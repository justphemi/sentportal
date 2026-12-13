import { z } from "zod";

// one title of a course, from a session onwards. a code can mean a
// different course over the years, so a course keeps every title it has
// had; the one for a session is the latest that starts on or before it.
export const courseTitleSchema = z.object({
  title: z.string().trim().min(1).max(200),
  fromSession: z.string(),
});
export type CourseTitle = z.infer<typeof courseTitleSchema>;

// a course in the course list. codes are added automatically the first time
// a result sheet has them; titles are filled in later by the hod or an
// advisor. stored as one value encrypted with the department key.
export const courseDetailsSchema = z.object({
  code: z.string(),
  // the session and level a result sheet first had this course in
  firstSeenSession: z.string(),
  firstSeenLevel: z.number().int(),
  // oldest first. empty until someone gives the course a title.
  titles: z.array(courseTitleSchema).default([]),
});
export type CourseDetails = z.infer<typeof courseDetailsSchema>;

// what one audit entry about a course says
export const courseAuditDetailsSchema = z.object({
  reason: z.string(),
  before: courseDetailsSchema,
  after: courseDetailsSchema,
});
export type CourseAuditDetails = z.infer<typeof courseAuditDetailsSchema>;
