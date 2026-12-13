import { randomUUID } from "node:crypto";
import type { DevicePublicKey } from "@sentportal/crypto";
import { and, eq } from "drizzle-orm";
import { encryptDeviceDetails } from "../../access/device-details";
import { recordActivity } from "../../activity/record-activity";
import { devicesTable, type DeviceRow } from "../../database/tables/devices-table";
import type { ApiTools } from "../../server/api-tools";

export type DeviceDetails = {
  readonly publicKey: DevicePublicKey;
  readonly name: string;
  readonly platform: string;
};

// finds this account's device by its public key. a device logging in for
// the first time is added as "waiting", and shows up in the hod's list.
export async function findOrRequestDevice(tools: ApiTools, accountId: string, details: DeviceDetails): Promise<DeviceRow> {
  const [existing] = await tools.database
    .select()
    .from(devicesTable)
    .where(and(eq(devicesTable.accountId, accountId), eq(devicesTable.publicKey, details.publicKey)))
    .limit(1);
  if (existing) {
    return existing;
  }

  const deviceId = randomUUID();
  const [created] = await tools.database
    .insert(devicesTable)
    .values({
      id: deviceId,
      accountId,
      publicKey: details.publicKey,
      ...encryptDeviceDetails(tools.serverLocker, deviceId, details.name, details.platform),
      status: "waiting",
    })
    // two logins at the same moment from the same device both end up with one row
    .onConflictDoNothing()
    .returning();

  if (!created) {
    return findOrRequestDevice(tools, accountId, details);
  }

  await recordActivity(tools, {
    accountId,
    deviceId,
    action: "device-requested",
    details: { deviceName: details.name, platform: details.platform },
  });
  return created;
}
