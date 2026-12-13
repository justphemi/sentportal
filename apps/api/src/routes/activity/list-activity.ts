import { mostActivityEntries, succeed, type ActivityEntry, type ApiRoutes } from "@sentportal/shared";
import { and, desc, eq, gte, lt, type SQL } from "drizzle-orm";
import { z } from "zod";
import { readAccount } from "../../access/account-details";
import { readDeviceDetails } from "../../access/device-details";
import { accountsTable } from "../../database/tables/accounts-table";
import { activityLogTable } from "../../database/tables/activity-log-table";
import { devicesTable } from "../../database/tables/devices-table";
import type { RouteHandler } from "../../server/route-handler";

const serverDetailsShape = z.record(z.string(), z.string());

// the activity log for the hod, newest first, filtered by person and dates.
// details the server recorded are decrypted here; details the app recorded
// stay encrypted with the department key.
export const listActivity: RouteHandler<ApiRoutes["listActivity"]> = async (input, { tools }) => {
  const filters: SQL[] = [];
  if (input.accountId) filters.push(eq(activityLogTable.accountId, input.accountId));
  if (input.since) filters.push(gte(activityLogTable.happenedAt, new Date(input.since)));
  if (input.until) filters.push(lt(activityLogTable.happenedAt, new Date(input.until)));

  const rows = await tools.database
    .select({ entry: activityLogTable, account: accountsTable, device: devicesTable })
    .from(activityLogTable)
    .leftJoin(accountsTable, eq(activityLogTable.accountId, accountsTable.id))
    .leftJoin(devicesTable, eq(activityLogTable.deviceId, devicesTable.id))
    .where(and(...filters))
    .orderBy(desc(activityLogTable.happenedAt))
    .limit(mostActivityEntries);

  const entries = rows.map(({ entry, account, device }): ActivityEntry => {
    let details: Record<string, string> | null = null;
    if (entry.encryptedDetails && entry.detailsKey === "server") {
      const read = tools.serverLocker.decryptJson(serverDetailsShape, entry.encryptedDetails, {
        table: "activity_log",
        rowId: entry.id,
        field: "details",
      });
      details = read.ok ? read.value : { problem: "these details can't be read" };
    }
    return {
      id: entry.id,
      happenedAt: entry.happenedAt.toISOString(),
      accountId: entry.accountId,
      accountName: account ? (readAccount(tools.serverLocker, account)?.name ?? "Unreadable account") : null,
      deviceName: device ? readDeviceDetails(tools.serverLocker, device).name : null,
      action: entry.action,
      details,
      departmentDetails: entry.detailsKey === "department" ? entry.encryptedDetails : null,
    };
  });

  const accounts = await tools.database.select().from(accountsTable).orderBy(accountsTable.createdAt);
  const people = accounts.map((account) => ({ accountId: account.id, name: readAccount(tools.serverLocker, account)?.name ?? "Unreadable account" }));
  return succeed({ entries, people });
};
