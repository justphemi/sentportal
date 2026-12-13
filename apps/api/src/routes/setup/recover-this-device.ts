import { hashesMatch, hashSecret, type SharedDepartmentKey } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import { devicesTable } from "../../database/tables/devices-table";
import type { RouteHandler } from "../../server/route-handler";

// approves the hod's new device after they unlocked the department key with
// their recovery code. the proof shows they really did, without the server
// ever seeing the key or the code.
export const recoverThisDevice: RouteHandler<ApiRoutes["recoverThisDevice"]> = async (input, { tools, session }) => {
  if (session.account.role !== "hod") {
    return fail("only-the-hod");
  }

  const [department] = await tools.database.select().from(departmentTable).limit(1);
  if (!department) {
    return fail("not-set-up");
  }

  const sentProofHash = hashSecret(tools.settings.serverKey, input.recoveryProof);
  if (!hashesMatch(sentProofHash, department.recoveryProofHash)) {
    return fail("wrong-proof");
  }

  await tools.database.transaction(async (transaction) => {
    await transaction
      .update(devicesTable)
      .set({
        status: "approved",
        // sealed by this device for itself; the server can't open it
        sharedDepartmentKey: input.sharedDepartmentKey as SharedDepartmentKey,
        decidedAt: new Date(),
        decidedBy: session.account.id,
      })
      .where(eq(devicesTable.id, session.device.id));
    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "device-recovered" },
      transaction,
    );
  });

  return succeed({ approved: true });
};
