import { hashSecret } from "@sentportal/crypto";
import { fail, succeed, type Result } from "@sentportal/shared";
import { and, eq, gt, isNull } from "drizzle-orm";
import { accountsTable } from "../database/tables/accounts-table";
import { devicesTable } from "../database/tables/devices-table";
import { sessionsTable } from "../database/tables/sessions-table";
import type { ApiTools, LoggedInSession } from "../server/api-tools";
import { readAccount } from "./account-details";

export type SessionProblem = "not-logged-in" | "account-deactivated" | "device-not-approved";

// reads "Authorization: Bearer <token>" and returns just the token
export function readBearerToken(authorizationHeader: string | undefined): string | null {
  const match = authorizationHeader?.match(/^Bearer ([A-Za-z0-9_-]{20,})$/);
  return match?.[1] ?? null;
}

// finds who is making a request from their session token.
// the account is checked on every request, so deactivating someone or
// revoking a device takes effect on their very next click.
export async function findSession(tools: ApiTools, token: string | null): Promise<Result<LoggedInSession, SessionProblem>> {
  if (!token) {
    return fail("not-logged-in");
  }

  const [found] = await tools.database
    .select({ session: sessionsTable, account: accountsTable, device: devicesTable })
    .from(sessionsTable)
    .innerJoin(accountsTable, eq(sessionsTable.accountId, accountsTable.id))
    .innerJoin(devicesTable, eq(sessionsTable.deviceId, devicesTable.id))
    .where(
      and(
        eq(sessionsTable.tokenHash, hashSecret(tools.settings.serverKey, token)),
        isNull(sessionsTable.endedAt),
        gt(sessionsTable.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!found) {
    return fail("not-logged-in");
  }
  if (!found.account.isActive) {
    return fail("account-deactivated");
  }
  // a waiting device may still check on its approval; rejected and revoked
  // devices can't do anything
  if (found.device.status === "rejected" || found.device.status === "revoked") {
    return fail("device-not-approved");
  }

  const account = readAccount(tools.serverLocker, found.account);
  if (!account) {
    return fail("not-logged-in");
  }

  return succeed({ sessionId: found.session.id, account, device: found.device });
}
