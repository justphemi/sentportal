import type { DepartmentKey, ServerKey } from "./crypto-types";
import { useSodium } from "./prepare-crypto";
import { textToBytes } from "./text-encoding";

const keyLength = 32;

// makes a brand new department key. this happens once, on the hod's
// computer, during setup. it is 32 bytes from the operating system's
// secure random source.
export function createDepartmentKey(): DepartmentKey {
  return useSodium().randombytes_buf(keyLength) as DepartmentKey;
}

// reads the api's server key from its base64 setting.
// returns null if it is missing or the wrong length, so the api can
// refuse to start instead of running with a weak key.
export function readServerKey(base64Setting: string | undefined): ServerKey | null {
  if (!base64Setting) {
    return null;
  }
  // the setting is made with node's standard base64, so we accept that
  // as well as the url safe form
  const urlSafe = base64Setting.trim().replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const bytes = textToBytes(urlSafe);
  if (!bytes || bytes.length !== keyLength) {
    return null;
  }
  return bytes as ServerKey;
}

// checks that bytes we got back (e.g. from opening a shared key) really
// look like a department key before we trust them
export function asDepartmentKey(bytes: Uint8Array): DepartmentKey | null {
  return bytes.length === keyLength ? (bytes as DepartmentKey) : null;
}
