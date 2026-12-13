import type { SharedDepartmentKey } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import { devicesTable } from "../../database/tables/devices-table";
import type { RouteHandler } from "../../server/route-handler";

// keeps the new key sealed for every approved device and closes the
// department to everything else until the change is finished
export const startKeyChange: RouteHandler<ApiRoutes["startKeyChange"]> = async (input, { tools, session }) =>
  tools.database.transaction(async (transaction) => {
    const [department] = await transaction.select().from(departmentTable).where(eq(departmentTable.id, 1)).for("update");
    if (!department) return fail("wrong-version");
    if (department.changingToVersion !== null) return fail("already-changing");
    if (input.toVersion !== department.keyVersion + 1) return fail("wrong-version");

    // the key has to reach every approved device and nothing else
    const approved = await transaction.select({ id: devicesTable.id }).from(devicesTable).where(eq(devicesTable.status, "approved"));
    const given = new Set(input.sharedKeys.map((each) => each.deviceId));
    if (given.size !== input.sharedKeys.length || given.size !== approved.length || approved.some((device) => !given.has(device.id))) {
      return fail("devices-changed");
    }

    for (const each of input.sharedKeys) {
      await transaction
        .update(devicesTable)
        .set({ pendingSharedKey: each.sharedDepartmentKey as SharedDepartmentKey })
        .where(and(eq(devicesTable.id, each.deviceId), eq(devicesTable.status, "approved")));
    }
    await transaction.update(departmentTable).set({ changingToVersion: input.toVersion }).where(eq(departmentTable.id, 1));
    await recordActivity(tools, { accountId: session.account.id, deviceId: session.device.id, action: "key-change-started" }, transaction);
    return succeed({ started: true as const });
  });
