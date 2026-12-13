import {
  createDeviceKeyPair,
  privateKeyToText,
  publicKeyFromPrivateKey,
  textToPrivateKey,
  type DeviceKeyPair,
} from "@sentportal/crypto";
import { hostname, release } from "node:os";
import { z } from "zod";
import { readProtected, saveProtected } from "./protected-file";

// this computer's identity: its own key pair, made the first time the app
// runs. the public key identifies the device to the server and the hod;
// the private key, which never leaves this computer, opens the department
// key once the hod approves the device.

const fileName = "device-identity";
const savedShape = z.object({ privateKey: z.string() });

let cached: DeviceKeyPair | null = null;

// loads this computer's key pair, making and saving one the first time
export async function loadDeviceIdentity(): Promise<DeviceKeyPair> {
  if (cached) {
    return cached;
  }

  const saved = await readProtected(fileName, savedShape);
  const savedPrivateKey = saved ? textToPrivateKey(saved.privateKey) : null;
  if (savedPrivateKey) {
    cached = { privateKey: savedPrivateKey, publicKey: publicKeyFromPrivateKey(savedPrivateKey) };
    return cached;
  }

  const created = createDeviceKeyPair();
  await saveProtected(fileName, { privateKey: privateKeyToText(created.privateKey) });
  cached = created;
  return created;
}

// how this computer is described to the hod in the approval list
export function describeThisComputer(): { name: string; platform: string } {
  const platformNames: Partial<Record<NodeJS.Platform, string>> = {
    win32: "Windows",
    darwin: "macOS",
    linux: "Linux",
  };
  return {
    name: hostname().replace(/\.local$/, "").slice(0, 100) || "Unnamed computer",
    platform: `${platformNames[process.platform] ?? process.platform} ${release()}`.slice(0, 50),
  };
}
