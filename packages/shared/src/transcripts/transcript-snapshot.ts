import { z } from "zod";
import { semesterSchema } from "../results/semester";

// everything a transcript was made from, frozen when it was made. the app
// encrypts it with the department key; the pdf is drawn from it on the
// computer, so saving it again later gives the same transcript.
export const transcriptSnapshotSchema = z.object({
  regNumber: z.string(),
  name: z.string(),
  entrySession: z.string(),
  // "400 level" or "Graduated", as it was when the transcript was made
  standing: z.string(),
  // the session the department was in when it was made
  madeInSession: z.string().nullable(),
  semesters: z.array(
    z.object({
      session: z.string(),
      semester: semesterSchema,
      level: z.number().int(),
      previousGpa: z.string().nullable(),
      gpa: z.string().nullable(),
      cgpa: z.string().nullable(),
      // the title the course had in that session, or none if it had none yet
      courses: z.array(z.object({ code: z.string(), title: z.string().nullable(), grade: z.string() })),
    }),
  ),
  // the cgpa of the latest semester that has one, exactly as saved
  finalCgpa: z.string().nullable(),
});
export type TranscriptSnapshot = z.infer<typeof transcriptSnapshotSchema>;
