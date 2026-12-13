import { randomUUID } from "node:crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { emailLookupFor, encryptAccountDetails } from "../../access/account-details";
import { checkAdvisorEmail } from "../../access/check-advisor-email";
import { recordActivity } from "../../activity/record-activity";
import { accountsTable } from "../../database/tables/accounts-table";
import type { RouteHandler } from "../../server/route-handler";

// adds a class advisor. nothing is emailed to them: they just open the app
// and log in with their email when they're ready.
export const addAdvisor: RouteHandler<ApiRoutes["addAdvisor"]> = async (input, { tools, session }) => {
  const email = checkAdvisorEmail(tools, input.email);
  if (!email.ok) {
    return email;
  }

  const advisorId = randomUUID();
  return tools.database.transaction(async (transaction) => {
    // the email lookup is unique, so an email already in use adds nothing
    const added = await transaction
      .insert(accountsTable)
      .values({
        id: advisorId,
        emailLookup: emailLookupFor(tools.settings.serverKey, email.value),
        ...encryptAccountDetails(tools.serverLocker, advisorId, email.value, input.name),
        role: "advisor",
      })
      .onConflictDoNothing()
      .returning({ id: accountsTable.id });

    if (added.length === 0) {
      return fail("email-taken");
    }

    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "advisor-added", details: { advisorId } },
      transaction,
    );
    return succeed({ advisorId });
  });
};
