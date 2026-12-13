import { z } from "zod";
import { accountSchema, thisDeviceSchema } from "../../accounts/account-types";
import { defineRoute } from "../define-route";
import { keyChangeStateSchema } from "./key-change-routes";

// is the department set up yet? before setup there is no department key,
// and the hod's first device has to create one.
export const departmentStateSchema = z.enum(["needs-setup", "ready"]);
export type DepartmentState = z.infer<typeof departmentStateSchema>;

// everything the app needs to know when it starts or comes back online:
// who is logged in, whether this device is approved, and (once approved)
// the department key sealed for this device
export const whoAmI = defineRoute({
  path: "/session/who-am-i",
  access: "logged-in-any-device",
  input: z.object({}),
  output: z.object({
    account: accountSchema,
    device: thisDeviceSchema,
    departmentState: departmentStateSchema,
    // only present once the device is approved and the department is set up
    sharedDepartmentKey: z.string().nullable(),
    keyVersion: z.number().int().nullable(),
    // a change of the department key under way, if any. only the hod
    // ever sees the new key here.
    keyChange: keyChangeStateSchema.nullable(),
  }),
  failures: [],
});

// the app sends this every minute while it is open, so the activity log
// knows how long each visit lasted even if the app is closed abruptly
export const stillHere = defineRoute({
  path: "/session/still-here",
  access: "logged-in-any-device",
  input: z.object({}),
  output: z.object({ recorded: z.literal(true) }),
  failures: [],
});
