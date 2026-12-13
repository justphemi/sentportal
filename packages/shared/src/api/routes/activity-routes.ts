import { z } from "zod";
import { defineRoute } from "../define-route";

// the activity log, for the hod only: what each person did in the app.
// details the server recorded are decrypted by the server (they are
// encrypted with the server key); any the app recorded come back
// encrypted with the department key for the app to read.

export const activityEntrySchema = z.object({
  id: z.string(),
  happenedAt: z.string(),
  accountId: z.string().nullable(),
  accountName: z.string().nullable(),
  deviceName: z.string().nullable(),
  action: z.string(),
  details: z.record(z.string(), z.string()).nullable(),
  departmentDetails: z.string().nullable(),
});
export type ActivityEntry = z.infer<typeof activityEntrySchema>;

// newest first, at most this many at once
export const mostActivityEntries = 2000;

export const listActivity = defineRoute({
  path: "/activity/list",
  access: "hod-only",
  input: z.object({
    accountId: z.string().nullable(),
    // whole days, as iso times; "until" is not included
    since: z.iso.datetime().nullable(),
    until: z.iso.datetime().nullable(),
  }),
  output: z.object({
    entries: z.array(activityEntrySchema),
    // everyone who can appear in the log, for the filter
    people: z.array(z.object({ accountId: z.string(), name: z.string() })),
  }),
  failures: [],
});
