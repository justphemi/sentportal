import type { EncryptedValue } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import type { RouteHandler } from "../../server/route-handler";
import { insertCohort } from "./add-class";

// moves the department into the next session and adds the new 100 level
// class, in one step: either both are saved or neither is.
// the hod's app works out the next session; the server can't read sessions,
// so it checks the version instead, which stops a double click (or two
// computers at once) from advancing twice.
export const advanceSession: RouteHandler<ApiRoutes["advanceSession"]> = async (input, { tools, session }) => {
  return tools.database.transaction(async (transaction) => {
    const [department] = await transaction.select().from(departmentTable).where(eq(departmentTable.id, 1)).for("update");
    if (!department?.encryptedCurrentSession) {
      return fail("session-not-set");
    }
    if (department.sessionVersion !== input.expectedSessionVersion) {
      return fail("changed-elsewhere");
    }

    const sessionVersion = department.sessionVersion + 1;
    await transaction
      .update(departmentTable)
      .set({ encryptedCurrentSession: input.encryptedCurrentSession as EncryptedValue, sessionVersion })
      .where(eq(departmentTable.id, 1));

    // the class may already exist if the hod added it early; that's fine
    const addedNewClass = await insertCohort(transaction, session, input.newCohort);

    await recordActivity(
      tools,
      {
        accountId: session.account.id,
        deviceId: session.device.id,
        action: "session-advanced",
        details: addedNewClass ? { newCohortId: input.newCohort.cohortId } : {},
      },
      transaction,
    );
    return succeed({ sessionVersion });
  });
};
