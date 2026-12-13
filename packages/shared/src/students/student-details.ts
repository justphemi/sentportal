import { z } from "zod";

// everything sentportal keeps about a student besides results. it is
// stored as one encrypted value per student, so none of it is readable on
// the server. names are kept exactly as the class list has them.
export const studentDetailsSchema = z.object({
  regNumber: z.string(),
  name: z.string(),
  // used to send the student their transcript. not every list has emails.
  email: z.string().nullable(),
});
export type StudentDetails = z.infer<typeof studentDetailsSchema>;
