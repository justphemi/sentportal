import { z } from "zod";
import { defineRoute } from "../define-route";

// first time setup, done once by the hod on their first device.
// the hod's app has already made the department key and the recovery code.
// the server receives only:
//   - the department key sealed for this device (it can't open it)
//   - the department key locked with the recovery code (it can't open it)
//   - the recovery proof, of which it stores only a hash
// and this device becomes the first approved device.
export const setUpDepartment = defineRoute({
  path: "/setup/department",
  access: "logged-in-any-device",
  input: z.object({
    sharedDepartmentKey: z.string().min(1),
    recoveryLockedKey: z.string().min(1),
    recoveryProof: z.string().min(1),
  }),
  output: z.object({ keyVersion: z.number().int() }),
  failures: ["already-set-up", "only-the-hod"],
});

// recovery on a new computer, step one: the hod's waiting device fetches
// the recovery-locked key, so the hod can unlock it with their code
export const getRecoveryLockedKey = defineRoute({
  path: "/setup/recovery-locked-key",
  access: "logged-in-any-device",
  input: z.object({}),
  output: z.object({ recoveryLockedKey: z.string() }),
  failures: ["not-set-up", "only-the-hod"],
});

// recovery, step two: the device proves it unlocked the key and seals the
// key for itself. the server checks the proof and approves the device.
export const recoverThisDevice = defineRoute({
  path: "/setup/recover-this-device",
  access: "logged-in-any-device",
  input: z.object({
    recoveryProof: z.string().min(1),
    sharedDepartmentKey: z.string().min(1),
  }),
  output: z.object({ approved: z.literal(true) }),
  failures: ["not-set-up", "wrong-proof", "only-the-hod"],
});
