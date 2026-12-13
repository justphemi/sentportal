import { hashSecret, type RecoveryLockedKey, type SharedDepartmentKey } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import { devicesTable } from "../../database/tables/devices-table";
import type { RouteHandler } from "../../server/route-handler";

const firstKeyVersion = 1;

// the one time setup. only the hod can do it, and only once. the hod's
// current device becomes the first approved device, holding the department
// key sealed for itself.
export const setUpDepartment: RouteHandler<ApiRoutes["setUpDepartment"]> = async (input, { tools, session }) => {
  // this route allows waiting devices (the hod's first device is waiting
  // until setup approves it), so the role is checked here instead
  if (session.account.role !== "hod") {
    return fail("only-the-hod");
  }

  const savedAll = await tools.database.transaction(async (transaction) => {
    // id 1 is the only allowed row, so a second setup attempt inserts nothing
    const inserted = await transaction
      .insert(departmentTable)
      .values({
        id: 1,
        keyVersion: firstKeyVersion,
        // the server can't open or check these two; it stores them for the hod's devices
        recoveryLockedKey: input.recoveryLockedKey as RecoveryLockedKey,
        recoveryProofHash: hashSecret(tools.settings.serverKey, input.recoveryProof),
        setUpBy: session.account.id,
      })
      .onConflictDoNothing()
      .returning({ id: departmentTable.id });
    if (inserted.length === 0) {
      return false;
    }

    await transaction
      .update(devicesTable)
      .set({
        status: "approved",
        sharedDepartmentKey: input.sharedDepartmentKey as SharedDepartmentKey,
        decidedAt: new Date(),
        decidedBy: session.account.id,
      })
      .where(eq(devicesTable.id, session.device.id));

    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "department-set-up" },
      transaction,
    );
    return true;
  });

  return savedAll ? succeed({ keyVersion: firstKeyVersion }) : fail("already-set-up");
};
