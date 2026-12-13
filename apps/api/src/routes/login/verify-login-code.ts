import { isValidDevicePublicKey } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { readAccount } from "../../access/account-details";
import { findActiveAccountByEmail } from "../../access/find-account-by-email";
import { startSession } from "../../access/start-session";
import { recordActivity } from "../../activity/record-activity";
import type { RouteHandler } from "../../server/route-handler";
import { checkLoginCode } from "./check-login-code";
import { findOrRequestDevice } from "./find-or-request-device";

// checks the emailed code and logs the person in on this device.
// a device seen for the first time starts as "waiting" for the hod.
export const verifyLoginCode: RouteHandler<ApiRoutes["verifyLoginCode"]> = async (input, { tools }) => {
  const found = await findActiveAccountByEmail(tools, input.email);
  if (!found) {
    return fail("failed");
  }
  const account = readAccount(tools.serverLocker, found.account);
  if (!account) {
    return fail("failed");
  }

  // the public key is checked before the code, so a bad request doesn't
  // use up a good code
  if (!isValidDevicePublicKey(input.device.publicKey)) {
    return fail("failed");
  }

  const codeCheck = await checkLoginCode(tools, found.account.emailLookup, input.code);
  if (!codeCheck.ok) {
    await recordActivity(tools, { accountId: account.id, deviceId: null, action: "login-code-wrong" });
    return codeCheck;
  }

  const device = await findOrRequestDevice(tools, account.id, {
    publicKey: input.device.publicKey,
    name: input.device.name,
    platform: input.device.platform,
  });

  // a rejected or revoked device stays that way. the app can ask again by
  // making a new key pair, which shows up to the hod as a new request.
  if (device.status === "rejected" || device.status === "revoked") {
    return fail("device-rejected");
  }

  const sessionToken = await startSession(tools, account.id, device.id);
  await recordActivity(tools, { accountId: account.id, deviceId: device.id, action: "logged-in" });

  return succeed({
    sessionToken,
    account,
    device: { id: device.id, status: device.status },
  });
};
