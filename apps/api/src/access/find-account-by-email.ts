import { cleanEmailAddress, isOnAllowedDomain, type EmailAddress } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { accountsTable, type AccountRow } from "../database/tables/accounts-table";
import type { ApiTools } from "../server/api-tools";
import { emailLookupFor } from "./account-details";

// finds an active account by the email someone typed.
// returns null for anything that shouldn't get a login code: not an email,
// not on the allowed domain, not an account, or deactivated. the caller
// treats all of these the same way, so nobody learns which one it was.
export async function findActiveAccountByEmail(
  tools: ApiTools,
  typedEmail: string,
): Promise<{ account: AccountRow; email: EmailAddress } | null> {
  const email = cleanEmailAddress(typedEmail);
  if (!email) {
    return null;
  }

  if (!isOnAllowedDomain(email, tools.settings.allowedEmailDomain)) {
    return null;
  }

  const [account] = await tools.database
    .select()
    .from(accountsTable)
    .where(eq(accountsTable.emailLookup, emailLookupFor(tools.settings.serverKey, email)))
    .limit(1);

  if (!account || !account.isActive) {
    return null;
  }
  return { account, email };
}
