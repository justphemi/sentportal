import { fail, succeed, type Result } from "@sentportal/shared";
import { asDepartmentKey } from "./create-main-keys";
import type { DepartmentKey, DevicePrivateKey, DevicePublicKey, SharedDepartmentKey } from "./crypto-types";
import { useSodium } from "./prepare-crypto";
import { bytesToText, textToBytes } from "./text-encoding";

// approving a device and giving it the department key are the same step.
//
// the hod's app seals the department key with the new device's public key
// (libsodium "sealed box": x25519 + xsalsa20-poly1305). the result goes
// through the server, but only the device holding the matching private key
// can open it. the server just passes it along.

// seals the department key for one device. runs on the hod's computer.
export function shareDepartmentKey(departmentKey: DepartmentKey, devicePublicKey: DevicePublicKey): SharedDepartmentKey {
  const sodium = useSodium();
  const publicKeyBytes = textToBytes(devicePublicKey);
  if (!publicKeyBytes) {
    throw new Error("device public key is not valid base64");
  }
  return bytesToText(sodium.crypto_box_seal(departmentKey, publicKeyBytes)) as SharedDepartmentKey;
}

// opens a sealed department key. runs on the device that was approved.
export function openSharedDepartmentKey(
  shared: SharedDepartmentKey,
  devicePublicKey: DevicePublicKey,
  devicePrivateKey: DevicePrivateKey,
): Result<DepartmentKey, "cannot-open"> {
  const sodium = useSodium();
  const sealedBytes = textToBytes(shared);
  const publicKeyBytes = textToBytes(devicePublicKey);
  if (!sealedBytes || !publicKeyBytes) {
    return fail("cannot-open");
  }
  try {
    const opened = asDepartmentKey(sodium.crypto_box_seal_open(sealedBytes, publicKeyBytes, devicePrivateKey));
    return opened ? succeed(opened) : fail("cannot-open");
  } catch {
    return fail("cannot-open");
  }
}
