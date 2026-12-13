import { randomUUID } from "node:crypto";
import { createSessionToken, hashSecret } from "@sentportal/crypto";
import { sessionsTable } from "../database/tables/sessions-table";
import type { ApiTools } from "../server/api-tools";

// a login lasts a week on the same device, then a new code is needed
const sessionLengthInDays = 7;

// starts a session for an account on a device and returns the token.
// the token is given to the app once; only its hash is saved.
export async function startSession(tools: ApiTools, accountId: string, deviceId: string): Promise<string> {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + sessionLengthInDays * 24 * 60 * 60 * 1000);

  await tools.database.insert(sessionsTable).values({
    id: randomUUID(),
    tokenHash: hashSecret(tools.settings.serverKey, token),
    accountId,
    deviceId,
    expiresAt,
  });

  return token;
}
