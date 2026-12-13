import { beforeAll, describe, expect, it } from "vitest";
import { createDepartmentKey } from "../create-main-keys";
import {
  createDeviceKeyPair,
  isValidDevicePublicKey,
  privateKeyToText,
  publicKeyFromPrivateKey,
  textToPrivateKey,
} from "../device-keys";
import { prepareCrypto } from "../prepare-crypto";
import { openSharedDepartmentKey, shareDepartmentKey } from "../share-department-key";

beforeAll(prepareCrypto);

describe("sharing the department key with a device", () => {
  it("lets the approved device open the key", () => {
    const departmentKey = createDepartmentKey();
    const device = createDeviceKeyPair();
    const shared = shareDepartmentKey(departmentKey, device.publicKey);
    const opened = openSharedDepartmentKey(shared, device.publicKey, device.privateKey);
    expect(opened.ok && Array.from(opened.value)).toEqual(Array.from(departmentKey));
  });

  it("doesn't let any other device open it", () => {
    const departmentKey = createDepartmentKey();
    const approved = createDeviceKeyPair();
    const stranger = createDeviceKeyPair();
    const shared = shareDepartmentKey(departmentKey, approved.publicKey);
    expect(openSharedDepartmentKey(shared, stranger.publicKey, stranger.privateKey)).toEqual({
      ok: false,
      reason: "cannot-open",
    });
  });

  it("saves and restores a device private key", () => {
    const device = createDeviceKeyPair();
    const restored = textToPrivateKey(privateKeyToText(device.privateKey));
    expect(restored && publicKeyFromPrivateKey(restored)).toBe(device.publicKey);
  });

  it("rejects public keys that aren't 32 bytes", () => {
    expect(isValidDevicePublicKey(createDeviceKeyPair().publicKey)).toBe(true);
    expect(isValidDevicePublicKey("abc")).toBe(false);
    expect(isValidDevicePublicKey("")).toBe(false);
  });
});
