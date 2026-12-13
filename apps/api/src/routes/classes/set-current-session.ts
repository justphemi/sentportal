import type { EncryptedValue } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, eq, sql } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import type { RouteHandler } from "../../server/route-handler";

// sets the current session for the first time, or corrects it.
// it only saves if nobody changed the session since the hod's app last
// read it; otherwise the app reloads and shows what is saved now.
export const setCurrentSession: RouteHandler<ApiRoutes["setCurrentSession"]> = async (input, { tools, session }) => {
  return tools.database.transaction(async (transaction) => {
    const [updated] = await transaction
      .update(departmentTable)
      .set({
        encryptedCurrentSession: input.encryptedCurrentSession as EncryptedValue,
        sessionVersion: sql`${departmentTable.sessionVersion} + 1`,
      })
      .where(and(eq(departmentTable.id, 1), eq(departmentTable.sessionVersion, input.expectedSessionVersion)))
      .returning({ sessionVersion: departmentTable.sessionVersion });
    if (!updated) {
      return fail("changed-elsewhere");
    }

    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "current-session-set" },
      transaction,
    );
    return succeed({ sessionVersion: updated.sessionVersion });
  });
};
