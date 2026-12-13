import type { SharedDepartmentKey } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import type { RouteHandler } from "../../server/route-handler";
import { decideOnDevice } from "./decide-on-device";

// approves a waiting device. the hod's app has already sealed the
// department key for this device's public key.
export const approveDevice: RouteHandler<ApiRoutes["approveDevice"]> = async (input, { tools, session }) => {
  const decided = await decideOnDevice(tools, session, {
    deviceId: input.deviceId,
    mustCurrentlyBe: "waiting",
    newStatus: "approved",
    // sealed by the hod's app; the server can't open it
    sharedDepartmentKey: input.sharedDepartmentKey as SharedDepartmentKey,
    action: "device-approved",
  });
  if (!decided.ok) {
    return fail(decided.reason === "wrong-status" ? "not-waiting" : decided.reason);
  }
  return succeed({ approved: true });
};
