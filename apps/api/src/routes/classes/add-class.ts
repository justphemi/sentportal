import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes, type NewCohort } from "@sentportal/shared";
import { recordActivity } from "../../activity/record-activity";
import type { DatabaseTransaction } from "../../database/connect-database";
import { cohortsTable } from "../../database/tables/cohorts-table";
import type { LoggedInSession } from "../../server/api-tools";
import type { RouteHandler } from "../../server/route-handler";

// saves a new class. returns false if a class for that entry session (or
// with that id) already exists, in which case nothing is saved.
// the values arrive already encrypted by the hod's app; the server stores
// them as they are.
export async function insertCohort(
  transaction: DatabaseTransaction,
  hod: LoggedInSession,
  cohort: NewCohort,
): Promise<boolean> {
  const added = await transaction
    .insert(cohortsTable)
    .values({
      id: cohort.cohortId,
      entrySessionLookup: cohort.entrySessionLookup as LookupHash,
      encryptedEntrySession: cohort.encryptedEntrySession as EncryptedValue,
      addedBy: hod.account.id,
    })
    .onConflictDoNothing()
    .returning({ id: cohortsTable.id });
  return added.length > 0;
}

// adds a class, e.g. one that was already running before sentportal
export const addClass: RouteHandler<ApiRoutes["addClass"]> = async (input, { tools, session }) => {
  return tools.database.transaction(async (transaction) => {
    if (!(await insertCohort(transaction, session, input))) {
      return fail("class-exists");
    }
    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "class-added", details: { cohortId: input.cohortId } },
      transaction,
    );
    return succeed({ cohortId: input.cohortId });
  });
};
