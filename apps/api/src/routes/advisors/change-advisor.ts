import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { emailLookupFor, encryptAccountDetails } from "../../access/account-details";
import { checkAdvisorEmail } from "../../access/check-advisor-email";
import { findAdvisor } from "../../access/find-advisor";
import { recordActivity } from "../../activity/record-activity";
import { isDuplicateError } from "../../database/is-duplicate-error";
import { accountsTable } from "../../database/tables/accounts-table";
import type { RouteHandler } from "../../server/route-handler";

// corrects an advisor's name or email. a new email takes effect for their
// next login; anyone already logged in stays logged in.
export const changeAdvisor: RouteHandler<ApiRoutes["changeAdvisor"]> = async (input, { tools, session }) => {
  const email = checkAdvisorEmail(tools, input.email);
  if (!email.ok) {
    return email;
  }

  try {
    return await tools.database.transaction(async (transaction) => {
      const advisor = await findAdvisor(tools, input.advisorId, transaction);
      if (!advisor) {
        return fail("advisor-not-found");
      }

      await transaction
        .update(accountsTable)
        .set({
          emailLookup: emailLookupFor(tools.settings.serverKey, email.value),
          ...encryptAccountDetails(tools.serverLocker, advisor.id, email.value, input.name),
        })
        .where(eq(accountsTable.id, advisor.id));

      await recordActivity(
        tools,
        { accountId: session.account.id, deviceId: session.device.id, action: "advisor-changed", details: { advisorId: advisor.id } },
        transaction,
      );
      return succeed({ changed: true });
    });
  } catch (error) {
    // the new email belongs to someone else (another advisor or the hod)
    if (isDuplicateError(error)) {
      return fail("email-taken");
    }
    throw error;
  }
};
