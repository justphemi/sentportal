import { z } from "zod";
import { defineRoute } from "../define-route";

// the course list: each code with the titles it has had. the app encrypts a
// course's details with the department key; the server only keeps them.

const encryptedValue = z.string().min(1).max(20_000);

export const storedCourseSchema = z.object({
  courseId: z.string(),
  encryptedDetails: z.string(),
  updatedAt: z.string(),
});
export type StoredCourse = z.infer<typeof storedCourseSchema>;

export const listCourses = defineRoute({
  path: "/courses/list",
  access: "approved-device",
  input: z.object({}),
  output: z.object({ courses: z.array(storedCourseSchema) }),
  failures: [],
});

// saves a course's new titles with an audit entry. carries the updatedAt
// the app saw, so a change from another computer isn't overwritten.
export const saveCourse = defineRoute({
  path: "/courses/save",
  access: "approved-device",
  input: z.object({
    courseId: z.string(),
    encryptedDetails: encryptedValue,
    expectedUpdatedAt: z.string(),
    audit: z.object({ auditId: z.uuid(), encryptedDetails: encryptedValue }),
  }),
  output: z.object({ saved: z.literal(true) }),
  failures: ["course-not-found", "changed-elsewhere"],
});
