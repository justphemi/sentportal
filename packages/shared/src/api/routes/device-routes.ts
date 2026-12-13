import { z } from "zod";
import { deviceStatusSchema, roleSchema } from "../../accounts/account-types";
import { defineRoute } from "../define-route";

// one row in the hod's device list
export const deviceListItemSchema = z.object({
  id: z.string(),
  status: deviceStatusSchema,
  name: z.string(),
  platform: z.string(),
  publicKey: z.string(),
  accountName: z.string(),
  accountEmail: z.string(),
  accountRole: roleSchema,
  requestedAt: z.string(),
  decidedAt: z.string().nullable(),
  lastSeenAt: z.string().nullable(),
});
export type DeviceListItem = z.infer<typeof deviceListItemSchema>;

// every device, newest first. waiting devices are what the hod acts on.
export const listDevices = defineRoute({
  path: "/devices/list",
  access: "hod-only",
  input: z.object({}),
  output: z.object({ devices: z.array(deviceListItemSchema) }),
  failures: [],
});

// approves a waiting device. the hod's app sends the department key sealed
// for that device's public key, which the server stores and passes on.
export const approveDevice = defineRoute({
  path: "/devices/approve",
  access: "hod-only",
  input: z.object({ deviceId: z.string(), sharedDepartmentKey: z.string().min(1) }),
  output: z.object({ approved: z.literal(true) }),
  failures: ["device-not-found", "not-waiting"],
});

// rejects a waiting device. it can't log in again with the same key pair.
export const rejectDevice = defineRoute({
  path: "/devices/reject",
  access: "hod-only",
  input: z.object({ deviceId: z.string() }),
  output: z.object({ rejected: z.literal(true) }),
  failures: ["device-not-found", "not-waiting"],
});

// revokes an approved device. its sessions end immediately.
// the hod can't revoke the device they are using right now.
export const revokeDevice = defineRoute({
  path: "/devices/revoke",
  access: "hod-only",
  input: z.object({ deviceId: z.string() }),
  output: z.object({ revoked: z.literal(true) }),
  failures: ["device-not-found", "not-approved", "cannot-revoke-this-device"],
});
