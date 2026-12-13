import { z } from "zod";
import { defineRoute } from "../define-route";

// a person's name as the hod types it
export const personNameSchema = z.string().trim().min(1).max(120);

// one row in the hod's list of class advisors
export const advisorListItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  isActive: z.boolean(),
  // the class they look after, if they have been given one
  cohortId: z.string().nullable(),
  addedAt: z.string(),
});
export type AdvisorListItem = z.infer<typeof advisorListItemSchema>;

// every class advisor, active or not, in the order they were added
export const listAdvisors = defineRoute({
  path: "/advisors/list",
  access: "hod-only",
  input: z.object({}),
  output: z.object({ advisors: z.array(advisorListItemSchema) }),
  failures: [],
});

// adds an advisor. from then on their email can get a login code.
// names and emails are checked again on the server; the app's checks are
// only there to give a quicker message.
export const addAdvisor = defineRoute({
  path: "/advisors/add",
  access: "hod-only",
  input: z.object({ email: z.string().max(254), name: personNameSchema }),
  output: z.object({ advisorId: z.string() }),
  failures: ["invalid-email", "email-not-allowed", "email-taken"],
});

// corrects an advisor's name or email
export const changeAdvisor = defineRoute({
  path: "/advisors/change",
  access: "hod-only",
  input: z.object({ advisorId: z.string(), email: z.string().max(254), name: personNameSchema }),
  output: z.object({ changed: z.literal(true) }),
  failures: ["advisor-not-found", "invalid-email", "email-not-allowed", "email-taken"],
});

// deactivating logs the advisor out everywhere at once and stops them
// logging in. they keep their class, so reactivating puts things back.
export const setAdvisorActive = defineRoute({
  path: "/advisors/set-active",
  access: "hod-only",
  input: z.object({ advisorId: z.string(), isActive: z.boolean() }),
  output: z.object({ isActive: z.boolean() }),
  failures: ["advisor-not-found"],
});
