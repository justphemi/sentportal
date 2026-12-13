import type { DevicePrivateKey, DevicePublicKey } from "./crypto-types";
import { useSodium } from "./prepare-crypto";
import { bytesToText, textToBytes } from "./text-encoding";

// every installed copy of the app makes its own x25519 key pair the first
// time it runs. the public half is sent to the server when the device asks
// for approval. the private half stays on the device, protected by the
// operating system's keychain, and is how the device opens the department
// key the hod shares with it.

export type DeviceKeyPair = {
  readonly publicKey: DevicePublicKey;
  readonly privateKey: DevicePrivateKey;
};

// makes a new key pair for this device
export function createDeviceKeyPair(): DeviceKeyPair {
  const pair = useSodium().crypto_box_keypair();
  return {
    publicKey: bytesToText(pair.publicKey) as DevicePublicKey,
    privateKey: pair.privateKey as DevicePrivateKey,
  };
}

// checks that text sent as a device public key is really 32 bytes of base64
export function isValidDevicePublicKey(text: string): text is DevicePublicKey {
  const bytes = textToBytes(text);
  return bytes !== null && bytes.length === useSodium().crypto_box_PUBLICKEYBYTES;
}

// the private key is saved to disk as text (after the keychain encrypts it)
export function privateKeyToText(privateKey: DevicePrivateKey): string {
  return bytesToText(privateKey);
}

// reads a saved private key back. returns null if it is damaged.
export function textToPrivateKey(text: string): DevicePrivateKey | null {
  const bytes = textToBytes(text);
  return bytes && bytes.length === useSodium().crypto_box_SECRETKEYBYTES ? (bytes as DevicePrivateKey) : null;
}

// works out the public key that belongs to a private key, so the app only
// has to store the private one
export function publicKeyFromPrivateKey(privateKey: DevicePrivateKey): DevicePublicKey {
  return bytesToText(useSodium().crypto_scalarmult_base(privateKey)) as DevicePublicKey;
}
