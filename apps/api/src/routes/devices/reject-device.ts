import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import type { RouteHandler } from "../../server/route-handler";
import { decideOnDevice } from "./decide-on-device";

// rejects a waiting device. it can't use the app, and its session ends.
export const rejectDevice: RouteHandler<ApiRoutes["rejectDevice"]> = async (input, { tools, session }) => {
  const decided = await decideOnDevice(tools, session, {
    deviceId: input.deviceId,
    mustCurrentlyBe: "waiting",
    newStatus: "rejected",
    action: "device-rejected",
  });
  if (!decided.ok) {
    return fail(decided.reason === "wrong-status" ? "not-waiting" : decided.reason);
  }
  return succeed({ rejected: true });
};
