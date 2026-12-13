import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import type { RouteHandler } from "../../server/route-handler";
import { decideOnDevice } from "./decide-on-device";

// takes access away from an approved device. its sessions end immediately.
// the hod can't revoke the computer they're using, or they'd lock themselves out.
export const revokeDevice: RouteHandler<ApiRoutes["revokeDevice"]> = async (input, { tools, session }) => {
  if (input.deviceId === session.device.id) {
    return fail("cannot-revoke-this-device");
  }
  const decided = await decideOnDevice(tools, session, {
    deviceId: input.deviceId,
    mustCurrentlyBe: "approved",
    newStatus: "revoked",
    action: "device-revoked",
  });
  if (!decided.ok) {
    return fail(decided.reason === "wrong-status" ? "not-approved" : decided.reason);
  }
  return succeed({ revoked: true });
};
