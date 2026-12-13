import { z } from "zod";
import { defineRoute } from "../define-route";

// changing the department key, for when a device was revoked or a computer
// lost: that device has seen the old key. the hod's app makes a new key,
// reads every encrypted value, encrypts it again with the new key and
// sends it back, then hands the new key to every approved device.
//
// while it runs the server refuses everything else, so nobody saves
// something with the old key halfway through. it takes a minute or so.

// every table that holds values encrypted with the department key
export const keyChangeTables = [
  "department",
  "cohorts",
  "students",
  "semester_results",
  "courses",
  "sheet_layouts",
  "audit_log",
  "transcripts",
  "transcript_returns",
] as const;
export const keyChangeTableSchema = z.enum(keyChangeTables);
export type KeyChangeTable = z.infer<typeof keyChangeTableSchema>;

// one row's encrypted values by field name (the same field names the app
// encrypts them under), plus its lookup hash where the table has one
export const keyChangeRowSchema = z.object({
  id: z.string().min(1).max(100),
  values: z.record(z.string().max(40), z.string().max(1_900_000).nullable()),
  lookup: z.string().max(100).nullable(),
});
export type KeyChangeRow = z.infer<typeof keyChangeRowSchema>;

// the key change under way, if there is one
export const keyChangeStateSchema = z.object({
  toVersion: z.number().int(),
  // the new key sealed for this device, so the hod can carry on after the
  // app was closed halfway
  sharedNewKey: z.string().nullable(),
});

// starts a change: the new key sealed for every approved device, the hod's
// own included. the list has to match the approved devices exactly.
export const startKeyChange = defineRoute({
  path: "/key-change/start",
  access: "hod-only",
  input: z.object({
    toVersion: z.number().int().min(2).max(65_535),
    sharedKeys: z
      .array(z.object({ deviceId: z.string().min(1).max(100), sharedDepartmentKey: z.string().min(1).max(500) }))
      .min(1)
      .max(100),
  }),
  output: z.object({ started: z.literal(true) }),
  failures: ["already-changing", "wrong-version", "devices-changed"],
});

// one page of a table's encrypted values, in id order
export const readForKeyChange = defineRoute({
  path: "/key-change/read",
  access: "hod-only",
  input: z.object({ table: keyChangeTableSchema, afterId: z.string().max(100).nullable() }),
  output: z.object({ rows: z.array(keyChangeRowSchema), nextAfterId: z.string().nullable() }),
  failures: ["not-changing"],
});

// saves values encrypted again with the new key. the server checks each
// one really carries the new key's version.
export const writeForKeyChange = defineRoute({
  path: "/key-change/write",
  access: "hod-only",
  input: z.object({ table: keyChangeTableSchema, rows: z.array(keyChangeRowSchema).min(1).max(500) }),
  output: z.object({ written: z.number().int() }),
  failures: ["not-changing", "not-the-new-key", "unknown-field"],
});

// finishes: the new key goes to every device and a new recovery code
// replaces the old one. refused if any value still uses the old key.
export const finishKeyChange = defineRoute({
  path: "/key-change/finish",
  access: "hod-only",
  input: z.object({ recoveryLockedKey: z.string().min(1).max(1000), recoveryProof: z.string().min(1).max(200) }),
  output: z.object({ keyVersion: z.number().int() }),
  failures: ["not-changing", "values-left"],
});
