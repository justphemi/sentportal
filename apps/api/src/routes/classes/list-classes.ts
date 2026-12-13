import { succeed, type ApiRoutes, type StoredCohort } from "@sentportal/shared";
import { desc, eq } from "drizzle-orm";
import { readAccount } from "../../access/account-details";
import { accountsTable } from "../../database/tables/accounts-table";
import { cohortAdvisorsTable } from "../../database/tables/cohort-advisors-table";
import { cohortsTable } from "../../database/tables/cohorts-table";
import { departmentTable } from "../../database/tables/department-table";
import type { RouteHandler } from "../../server/route-handler";

// the current session and the classes this person may see.
// the hod sees every class; an advisor sees only the class they look after,
// or none if they haven't been given one yet.
export const listClasses: RouteHandler<ApiRoutes["listClasses"]> = async (_input, { tools, session }) => {
  const [department] = await tools.database.select().from(departmentTable).limit(1);

  const query = tools.database
    .select({ cohort: cohortsTable, advisor: accountsTable })
    .from(cohortsTable)
    .leftJoin(cohortAdvisorsTable, eq(cohortAdvisorsTable.cohortId, cohortsTable.id))
    .leftJoin(accountsTable, eq(accountsTable.id, cohortAdvisorsTable.accountId))
    .orderBy(desc(cohortsTable.addedAt));
  const rows =
    session.account.role === "hod" ? await query : await query.where(eq(cohortAdvisorsTable.accountId, session.account.id));

  const cohorts = rows.map(({ cohort, advisor }): StoredCohort => {
    const advisorDetails = advisor ? readAccount(tools.serverLocker, advisor) : null;
    return {
      id: cohort.id,
      encryptedEntrySession: cohort.encryptedEntrySession,
      advisorId: advisor?.id ?? null,
      advisorName: advisor ? (advisorDetails?.name ?? "Unreadable account") : null,
      addedAt: cohort.addedAt.toISOString(),
    };
  });

  return succeed({
    encryptedCurrentSession: department?.encryptedCurrentSession ?? null,
    sessionVersion: department?.sessionVersion ?? 0,
    cohorts,
  });
};
