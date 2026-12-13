import { z } from "zod";

// the two kinds of account. there is exactly one hod.
export const roleSchema = z.enum(["hod", "advisor"]);
export type Role = z.infer<typeof roleSchema>;

// a device starts as waiting until the hod approves or rejects it.
// an approved device can later be revoked.
export const deviceStatusSchema = z.enum(["waiting", "approved", "rejected", "revoked"]);
export type DeviceStatus = z.infer<typeof deviceStatusSchema>;

// what the app knows about the person who is logged in
export const accountSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: roleSchema,
});
export type Account = z.infer<typeof accountSchema>;

// what the app knows about the device it is running on
export const thisDeviceSchema = z.object({
  id: z.string(),
  status: deviceStatusSchema,
});
export type ThisDevice = z.infer<typeof thisDeviceSchema>;
