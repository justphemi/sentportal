import { fail, succeed, type Result } from "@sentportal/shared";
import { and, eq } from "drizzle-orm";
import type { DatabaseTransaction } from "../database/connect-database";
import { cohortAdvisorsTable } from "../database/tables/cohort-advisors-table";
import { cohortsTable } from "../database/tables/cohorts-table";
import type { ApiTools, LoggedInSession } from "../server/api-tools";

// checks that this person may work on this class: the hod may work on any
// class, an advisor only on the class they have been given.
// checked on every request, so moving an advisor to another class takes
// effect at once. inside a transaction the class row is locked, so it
// can't be removed halfway through a save.
export async function checkClassAccess(
  tools: ApiTools,
  session: LoggedInSession,
  cohortId: string,
  transaction?: DatabaseTransaction,
): Promise<Result<true, "class-not-found" | "not-your-class">> {
  const query = (transaction ?? tools.database)
    .select({ id: cohortsTable.id })
    .from(cohortsTable)
    .where(eq(cohortsTable.id, cohortId))
    .limit(1);
  const [cohort] = transaction ? await query.for("update") : await query;
  if (!cohort) {
    return fail("class-not-found");
  }
  if (session.account.role === "hod") {
    return succeed(true);
  }

  const [assignment] = await (transaction ?? tools.database)
    .select({ cohortId: cohortAdvisorsTable.cohortId })
    .from(cohortAdvisorsTable)
    .where(and(eq(cohortAdvisorsTable.cohortId, cohortId), eq(cohortAdvisorsTable.accountId, session.account.id)))
    .limit(1);
  return assignment ? succeed(true) : fail("not-your-class");
}
