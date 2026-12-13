import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, eq, isNull } from "drizzle-orm";
import { findAdvisor } from "../../access/find-advisor";
import { recordActivity } from "../../activity/record-activity";
import { accountsTable } from "../../database/tables/accounts-table";
import { sessionsTable } from "../../database/tables/sessions-table";
import type { RouteHandler } from "../../server/route-handler";

// deactivates or reactivates an advisor. deactivating ends every session
// they have, on every computer, straight away. their computers stay
// approved and their class stays theirs, so reactivating is a single step.
export const setAdvisorActive: RouteHandler<ApiRoutes["setAdvisorActive"]> = async (input, { tools, session }) => {
  return tools.database.transaction(async (transaction) => {
    const advisor = await findAdvisor(tools, input.advisorId, transaction);
    if (!advisor) {
      return fail("advisor-not-found");
    }
    // already as asked: nothing to change or record
    if (advisor.isActive === input.isActive) {
      return succeed({ isActive: input.isActive });
    }

    await transaction.update(accountsTable).set({ isActive: input.isActive }).where(eq(accountsTable.id, advisor.id));
    if (!input.isActive) {
      await transaction
        .update(sessionsTable)
        .set({ endedAt: new Date() })
        .where(and(eq(sessionsTable.accountId, advisor.id), isNull(sessionsTable.endedAt)));
    }

    await recordActivity(
      tools,
      {
        accountId: session.account.id,
        deviceId: session.device.id,
        action: input.isActive ? "advisor-reactivated" : "advisor-deactivated",
        details: { advisorId: advisor.id },
      },
      transaction,
    );
    return succeed({ isActive: input.isActive });
  });
};
