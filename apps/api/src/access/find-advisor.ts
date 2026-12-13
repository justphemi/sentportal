import { and, eq } from "drizzle-orm";
import type { DatabaseTransaction } from "../database/connect-database";
import { accountsTable, type AccountRow } from "../database/tables/accounts-table";
import type { ApiTools } from "../server/api-tools";

// finds a class advisor's account by id. the hod's own account is never
// returned, so no advisor route can be used to change or deactivate the hod.
// pass a transaction to lock the row until the transaction ends.
export async function findAdvisor(
  tools: ApiTools,
  advisorId: string,
  transaction?: DatabaseTransaction,
): Promise<AccountRow | null> {
  const query = (transaction ?? tools.database)
    .select()
    .from(accountsTable)
    .where(and(eq(accountsTable.id, advisorId), eq(accountsTable.role, "advisor")))
    .limit(1);
  const [advisor] = transaction ? await query.for("update") : await query;
  return advisor ?? null;
}
