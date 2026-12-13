import { randomUUID } from "node:crypto";
import { createLoginCode, hashSecret } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, eq, gt, isNull } from "drizzle-orm";
import { findActiveAccountByEmail } from "../../access/find-account-by-email";
import { recordActivity } from "../../activity/record-activity";
import { loginCodesTable } from "../../database/tables/login-codes-table";
import { loginCodeEmail } from "../../email/login-code-email";
import type { RouteHandler } from "../../server/route-handler";

const minutesValid = 10;
// at most this many codes per email in the window below
const maxCodesPerWindow = 5;
const windowInMinutes = 15;

// sends a login code, but only to an email the hod has added.
// for any other email nothing is sent and the answer is simply "failed".
export const requestLoginCode: RouteHandler<ApiRoutes["requestLoginCode"]> = async (input, { tools }) => {
  const found = await findActiveAccountByEmail(tools, input.email);
  if (!found) {
    return fail("failed");
  }
  const { account, email } = found;

  // stop someone from flooding a person's inbox with codes
  const windowStart = new Date(Date.now() - windowInMinutes * 60 * 1000);
  const recentCodes = await tools.database
    .select({ id: loginCodesTable.id })
    .from(loginCodesTable)
    .where(and(eq(loginCodesTable.emailLookup, account.emailLookup), gt(loginCodesTable.createdAt, windowStart)));
  if (recentCodes.length >= maxCodesPerWindow) {
    return fail("too-many-requests");
  }

  // a new code replaces any earlier unused one, so only the latest email works
  await tools.database
    .update(loginCodesTable)
    .set({ usedAt: new Date() })
    .where(and(eq(loginCodesTable.emailLookup, account.emailLookup), isNull(loginCodesTable.usedAt)));

  const code = createLoginCode();
  await tools.database.insert(loginCodesTable).values({
    id: randomUUID(),
    emailLookup: account.emailLookup,
    // the email lookup is mixed in, so a code hash is only valid for its own account
    codeHash: hashSecret(tools.settings.serverKey, `${account.emailLookup}:${code}`),
    expiresAt: new Date(Date.now() + minutesValid * 60 * 1000),
  });

  const sent = await tools.sendEmail(loginCodeEmail(email, code, minutesValid));
  if (!sent) {
    throw new Error("the login code email could not be sent");
  }

  await recordActivity(tools, { accountId: account.id, deviceId: null, action: "login-code-sent" });
  return succeed({ sent: true });
};
