import { eq } from "drizzle-orm";
import { readAccount } from "../../access/account-details";
import { accountsTable } from "../../database/tables/accounts-table";
import type { ApiTools } from "../../server/api-tools";

// the email address of an account, or of the hod; null if there is none
export async function emailOfAccount(tools: ApiTools, accountId: string): Promise<string | null> {
  const [row] = await tools.database.select().from(accountsTable).where(eq(accountsTable.id, accountId)).limit(1);
  return row && row.isActive ? (readAccount(tools.serverLocker, row)?.email ?? null) : null;
}

export async function emailOfHod(tools: ApiTools): Promise<string | null> {
  const [row] = await tools.database.select().from(accountsTable).where(eq(accountsTable.role, "hod")).limit(1);
  return row ? (readAccount(tools.serverLocker, row)?.email ?? null) : null;
}
