import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq, or } from "drizzle-orm";
import { findAdvisor } from "../../access/find-advisor";
import { recordActivity } from "../../activity/record-activity";
import { cohortAdvisorsTable } from "../../database/tables/cohort-advisors-table";
import { cohortsTable } from "../../database/tables/cohorts-table";
import type { RouteHandler } from "../../server/route-handler";

// gives a class to an advisor, or leaves it without one.
// whoever had the class before loses it, and the advisor leaves any class
// they had before, so the one-to-one rule always holds.
export const assignAdvisor: RouteHandler<ApiRoutes["assignAdvisor"]> = async (input, { tools, session }) => {
  return tools.database.transaction(async (transaction) => {
    const [cohort] = await transaction
      .select({ id: cohortsTable.id })
      .from(cohortsTable)
      .where(eq(cohortsTable.id, input.cohortId))
      .for("update")
      .limit(1);
    if (!cohort) {
      return fail("class-not-found");
    }

    if (input.advisorId === null) {
      await transaction.delete(cohortAdvisorsTable).where(eq(cohortAdvisorsTable.cohortId, cohort.id));
      await recordActivity(
        tools,
        { accountId: session.account.id, deviceId: session.device.id, action: "advisor-unassigned", details: { cohortId: cohort.id } },
        transaction,
      );
      return succeed({ assigned: true });
    }

    const advisor = await findAdvisor(tools, input.advisorId, transaction);
    if (!advisor) {
      return fail("advisor-not-found");
    }
    if (!advisor.isActive) {
      return fail("advisor-deactivated");
    }

    await transaction
      .delete(cohortAdvisorsTable)
      .where(or(eq(cohortAdvisorsTable.cohortId, cohort.id), eq(cohortAdvisorsTable.accountId, advisor.id)));
    await transaction.insert(cohortAdvisorsTable).values({
      cohortId: cohort.id,
      accountId: advisor.id,
      assignedBy: session.account.id,
    });

    await recordActivity(
      tools,
      {
        accountId: session.account.id,
        deviceId: session.device.id,
        action: "advisor-assigned",
        details: { cohortId: cohort.id, advisorId: advisor.id },
      },
      transaction,
    );
    return succeed({ assigned: true });
  });
};
