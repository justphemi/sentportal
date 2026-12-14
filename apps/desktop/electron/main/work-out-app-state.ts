import { openSharedDepartmentKey, type SharedDepartmentKey } from "@sentportal/crypto";
import { fail, succeed } from "@sentportal/shared";
import type { AppState, BridgeResult } from "../bridge/bridge-types";
import { callApi } from "./call-api";
import { forgetDepartmentKey, heldDepartmentKey, holdDepartmentKey } from "./department-key-holder";
import { loadDeviceIdentity } from "./device-identity";
import { rememberRole } from "./signed-in-role";
import { readSessionToken } from "./saved-session";

// asks the server who is logged in on this computer and decides which
// screen the app should show. when the device is approved, this is also
// where the department key is opened with the device's private key.
export async function workOutAppState(): Promise<BridgeResult<AppState>> {
  if (!(await readSessionToken())) {
    forgetDepartmentKey();
    return succeed({ screen: "logged-out" });
  }

  const reply = await callApi("whoAmI", {});
  if (!reply.ok) {
    switch (reply.reason) {
      case "no-connection":
        return succeed({ screen: "offline" });
      case "not-logged-in":
      case "account-deactivated":
      case "device-not-approved":
        forgetDepartmentKey();
        return succeed({ screen: "logged-out" });
      default:
        return fail(reply.reason);
    }
  }

  const { account, device, departmentState, sharedDepartmentKey, keyVersion } = reply.value;

  if (departmentState === "needs-setup") {
    return account.role === "hod"
      ? succeed({ screen: "needs-setup", account })
      : succeed({ screen: "waiting", account, canRecover: false });
  }

  if (device.status !== "approved" || !sharedDepartmentKey || keyVersion === null) {
    forgetDepartmentKey();
    return succeed({ screen: "waiting", account, canRecover: account.role === "hod" });
  }

  // already unlocked with this same key version: nothing more to do
  rememberRole(account.role);
  if (heldDepartmentKey()?.keyVersion === keyVersion) {
    return succeed({ screen: "ready", account, deviceId: device.id });
  }

  const identity = await loadDeviceIdentity();
  const opened = openSharedDepartmentKey(sharedDepartmentKey as SharedDepartmentKey, identity.publicKey, identity.privateKey);
  if (!opened.ok) {
    // the key wasn't sealed for this device. that should never happen, and
    // using the app without the key would show nothing, so stop here.
    return fail("cannot-open-department-key");
  }
  holdDepartmentKey(opened.value, keyVersion);
  return succeed({ screen: "ready", account, deviceId: device.id });
}
