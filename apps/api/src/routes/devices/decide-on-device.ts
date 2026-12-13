import type { SharedDepartmentKey } from "@sentportal/crypto";
import { fail, succeed, type DeviceStatus, type Result } from "@sentportal/shared";
import { and, eq, isNull } from "drizzle-orm";
import { recordActivity, type ServerAction } from "../../activity/record-activity";
import { devicesTable } from "../../database/tables/devices-table";
import { sessionsTable } from "../../database/tables/sessions-table";
import type { ApiTools, LoggedInSession } from "../../server/api-tools";

type Decision = {
  readonly deviceId: string;
  // the status the device must have now for this decision to make sense
  readonly mustCurrentlyBe: DeviceStatus;
  readonly newStatus: DeviceStatus;
  readonly sharedDepartmentKey?: SharedDepartmentKey;
  readonly action: ServerAction;
};

// approving, rejecting and revoking all follow the same steps, so they share
// this: check the device's current status, change it, end its sessions if
// it lost access, and record who did it. all in one transaction.
export async function decideOnDevice(
  tools: ApiTools,
  hod: LoggedInSession,
  decision: Decision,
): Promise<Result<true, "device-not-found" | "wrong-status">> {
  return tools.database.transaction(async (transaction) => {
    const [device] = await transaction
      .select()
      .from(devicesTable)
      .where(eq(devicesTable.id, decision.deviceId))
      .for("update")
      .limit(1);

    if (!device) {
      return fail("device-not-found");
    }
    if (device.status !== decision.mustCurrentlyBe) {
      return fail("wrong-status");
    }

    await transaction
      .update(devicesTable)
      .set({
        status: decision.newStatus,
        // a device that loses access also loses its copy of the key
        sharedDepartmentKey: decision.sharedDepartmentKey ?? null,
        decidedAt: new Date(),
        decidedBy: hod.account.id,
      })
      .where(eq(devicesTable.id, device.id));

    if (decision.newStatus !== "approved") {
      await transaction
        .update(sessionsTable)
        .set({ endedAt: new Date() })
        .where(and(eq(sessionsTable.deviceId, device.id), isNull(sessionsTable.endedAt)));
    }

    await recordActivity(
      tools,
      { accountId: hod.account.id, deviceId: hod.device.id, action: decision.action, details: { deviceId: device.id } },
      transaction,
    );
    return succeed(true);
  });
}
