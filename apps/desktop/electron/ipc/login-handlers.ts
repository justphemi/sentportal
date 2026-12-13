import { fail, succeed } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import { forgetDepartmentKey } from "../main/department-key-holder";
import { describeThisComputer, loadDeviceIdentity } from "../main/device-identity";
import { forgetSession, saveSessionToken } from "../main/saved-session";
import { workOutAppState } from "../main/work-out-app-state";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// logging in and out
export function registerLoginHandlers(): void {
  // step one: ask for a code by email
  handleBridgeCall("login.requestCode", async (email: unknown) => {
    if (!isText(email, 254)) {
      return fail("failed");
    }
    const reply = await callApi("requestLoginCode", { email });
    return reply.ok ? succeed(true) : reply;
  });

  // step two: send the code with this computer's public key, save the
  // session, then work out where the app should go next
  handleBridgeCall("login.verifyCode", async (email: unknown, code: unknown) => {
    if (!isText(email, 254) || !isText(code, 6) || !/^\d{6}$/.test(code)) {
      return fail("wrong-code");
    }
    const identity = await loadDeviceIdentity();
    const reply = await callApi("verifyLoginCode", {
      email,
      code,
      device: { publicKey: identity.publicKey, ...describeThisComputer() },
    });
    if (!reply.ok) {
      return reply;
    }
    await saveSessionToken(reply.value.sessionToken);
    return workOutAppState();
  });

  // ends the session on the server (if it can be reached) and forgets it here either way
  handleBridgeCall("login.logOut", async () => {
    await callApi("logOut", {});
    await forgetSession();
    forgetDepartmentKey();
    return succeed(true);
  });
}
