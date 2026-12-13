import type { DataLocker } from "@sentportal/crypto";
import type { DeviceRow } from "../database/tables/devices-table";

// device names can say a lot about a person ("ada's macbook"), so they are
// encrypted with the server key like account details

function nameLocation(deviceId: string) {
  return { table: "devices", rowId: deviceId, field: "name" };
}
function platformLocation(deviceId: string) {
  return { table: "devices", rowId: deviceId, field: "platform" };
}

// encrypts a new device's name and platform for saving
export function encryptDeviceDetails(locker: DataLocker, deviceId: string, name: string, platform: string) {
  return {
    encryptedName: locker.encryptText(name, nameLocation(deviceId)),
    encryptedPlatform: locker.encryptText(platform, platformLocation(deviceId)),
  };
}

// decrypts a device's name and platform for the hod's device list.
// a device that won't decrypt is still listed, so the hod can revoke it.
export function readDeviceDetails(locker: DataLocker, row: DeviceRow): { name: string; platform: string } {
  const name = locker.decryptText(row.encryptedName, nameLocation(row.id));
  const platform = locker.decryptText(row.encryptedPlatform, platformLocation(row.id));
  return {
    name: name.ok ? name.value : "Unreadable device name",
    platform: platform.ok ? platform.value : "Unknown",
  };
}
