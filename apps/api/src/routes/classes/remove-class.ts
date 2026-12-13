import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { cohortsTable } from "../../database/tables/cohorts-table";
import { studentsTable } from "../../database/tables/students-table";
import type { RouteHandler } from "../../server/route-handler";

// removes a class added by mistake. its advisor is freed for another class.
// a class with students can't be removed, so no records are lost.
export const removeClass: RouteHandler<ApiRoutes["removeClass"]> = async (input, { tools, session }) => {
  return tools.database.transaction(async (transaction) => {
    const [student] = await transaction
      .select({ id: studentsTable.id })
      .from(studentsTable)
      .where(eq(studentsTable.cohortId, input.cohortId))
      .limit(1);
    if (student) {
      return fail("class-has-students");
    }

    const removed = await transaction
      .delete(cohortsTable)
      .where(eq(cohortsTable.id, input.cohortId))
      .returning({ id: cohortsTable.id });
    if (removed.length === 0) {
      return fail("class-not-found");
    }
    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "class-removed", details: { cohortId: input.cohortId } },
      transaction,
    );
    return succeed({ removed: true });
  });
};
