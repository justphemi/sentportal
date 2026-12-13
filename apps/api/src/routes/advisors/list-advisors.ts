import { succeed, type AdvisorListItem, type ApiRoutes } from "@sentportal/shared";
import { asc, eq } from "drizzle-orm";
import { readAccount } from "../../access/account-details";
import { accountsTable } from "../../database/tables/accounts-table";
import { cohortAdvisorsTable } from "../../database/tables/cohort-advisors-table";
import type { RouteHandler } from "../../server/route-handler";

// every class advisor with the class they look after, oldest first
export const listAdvisors: RouteHandler<ApiRoutes["listAdvisors"]> = async (_input, { tools }) => {
  const rows = await tools.database
    .select({ account: accountsTable, cohortId: cohortAdvisorsTable.cohortId })
    .from(accountsTable)
    .leftJoin(cohortAdvisorsTable, eq(cohortAdvisorsTable.accountId, accountsTable.id))
    .where(eq(accountsTable.role, "advisor"))
    .orderBy(asc(accountsTable.createdAt));

  const advisors = rows.map(({ account, cohortId }): AdvisorListItem => {
    const details = readAccount(tools.serverLocker, account);
    return {
      id: account.id,
      name: details?.name ?? "Unreadable account",
      email: details?.email ?? "",
      isActive: account.isActive,
      cohortId,
      addedAt: account.createdAt.toISOString(),
    };
  });

  return succeed({ advisors });
};
