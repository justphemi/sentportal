import { hashSecret, type RecoveryLockedKey } from "@sentportal/crypto";
import { fail, keyChangeTables, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import { devicesTable } from "../../database/tables/devices-table";
import type { RouteHandler } from "../../server/route-handler";
import { keyChangeColumns, startOfValuesFor } from "./key-change-columns";

// ends the change: checks no value is left on the old key, then gives
// every device its new key and keeps the new recovery code's lock. until
// this runs, every device still has the old key, so nothing is lost if
// the hod's app stops halfway.
export const finishKeyChange: RouteHandler<ApiRoutes["finishKeyChange"]> = async (input, { tools, session }) =>
  tools.database.transaction(async (transaction) => {
    const [department] = await transaction.select().from(departmentTable).where(eq(departmentTable.id, 1)).for("update");
    const toVersion = department?.changingToVersion ?? null;
    if (toVersion === null) return fail("not-changing");

    const start = startOfValuesFor(toVersion);
    for (const table of keyChangeTables) {
      for (const column of Object.values(keyChangeColumns[table].fields)) {
        const left = await transaction.execute<{ left: number }>(
          sql`select count(*)::int as "left" from ${sql.identifier(table)} where ${sql.identifier(column)} is not null and left(${sql.identifier(column)}, 4) <> ${start}`,
        );
        if ((left.rows[0]?.left ?? 0) > 0) return fail("values-left");
      }
    }

    await transaction
      .update(devicesTable)
      .set({ sharedDepartmentKey: sql`${devicesTable.pendingSharedKey}`, pendingSharedKey: null })
      .where(and(isNotNull(devicesTable.pendingSharedKey), eq(devicesTable.status, "approved")));
    await transaction.update(devicesTable).set({ pendingSharedKey: null }).where(isNotNull(devicesTable.pendingSharedKey));
    await transaction
      .update(departmentTable)
      .set({
        keyVersion: toVersion,
        changingToVersion: null,
        recoveryLockedKey: input.recoveryLockedKey as RecoveryLockedKey,
        recoveryProofHash: hashSecret(tools.settings.serverKey, input.recoveryProof),
      })
      .where(eq(departmentTable.id, 1));
    await recordActivity(tools, { accountId: session.account.id, deviceId: session.device.id, action: "key-changed" }, transaction);
    return succeed({ keyVersion: toVersion });
  });
