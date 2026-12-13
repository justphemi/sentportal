import { succeed, type ApiRoutes, type DeviceListItem } from "@sentportal/shared";
import { desc, eq } from "drizzle-orm";
import { readAccount } from "../../access/account-details";
import { readDeviceDetails } from "../../access/device-details";
import { accountsTable } from "../../database/tables/accounts-table";
import { devicesTable } from "../../database/tables/devices-table";
import type { RouteHandler } from "../../server/route-handler";

// every device that has ever asked to log in, newest first, with whose it is
export const listDevices: RouteHandler<ApiRoutes["listDevices"]> = async (_input, { tools }) => {
  const rows = await tools.database
    .select({ device: devicesTable, account: accountsTable })
    .from(devicesTable)
    .innerJoin(accountsTable, eq(devicesTable.accountId, accountsTable.id))
    .orderBy(desc(devicesTable.requestedAt));

  const devices = rows.map(({ device, account }): DeviceListItem => {
    const owner = readAccount(tools.serverLocker, account);
    const details = readDeviceDetails(tools.serverLocker, device);
    return {
      id: device.id,
      status: device.status,
      name: details.name,
      platform: details.platform,
      publicKey: device.publicKey,
      accountName: owner?.name ?? "Unreadable account",
      accountEmail: owner?.email ?? "",
      accountRole: account.role,
      requestedAt: device.requestedAt.toISOString(),
      decidedAt: device.decidedAt?.toISOString() ?? null,
      lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
    };
  });

  return succeed({ devices });
};
