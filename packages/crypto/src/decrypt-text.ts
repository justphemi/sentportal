import { fail, succeed, type Result } from "@sentportal/shared";
import type { EncryptedValue, PurposeKey } from "./crypto-types";
import { joinEncryptedValue, splitEncryptedValue } from "./encrypted-value-format";
import { useSodium } from "./prepare-crypto";
import { bytesToString, textToBytes } from "./text-encoding";
import { locationToBytes, type ValueLocation } from "./value-location";

export type DecryptFailure =
  // not base64, too short, or a format version we don't know
  | "unreadable"
  // encrypted with a key version we don't have
  | "unknown-key-version"
  // wrong key, wrong location, or the value was changed after it was saved
  | "tampered-or-wrong-key";

// finds which key version a stored value was encrypted with, without decrypting it
export function readKeyVersion(stored: EncryptedValue): number | null {
  const bytes = textToBytes(stored);
  return bytes ? (splitEncryptedValue(bytes)?.keyVersion ?? null) : null;
}

// decrypts one value saved by encryptText.
// `keysByVersion` holds every key version we can open, which matters
// after a key rotation when old values may still use an older key.
export function decryptText(
  keysByVersion: ReadonlyMap<number, PurposeKey>,
  stored: EncryptedValue,
  location: ValueLocation,
): Result<string, DecryptFailure> {
  const bytes = textToBytes(stored);
  const parts = bytes ? splitEncryptedValue(bytes) : null;
  if (!parts) {
    return fail("unreadable");
  }

  const encryptionKey = keysByVersion.get(parts.keyVersion);
  if (!encryptionKey) {
    return fail("unknown-key-version");
  }

  const associatedData = joinEncryptedValue(parts.header, locationToBytes(location));

  // libsodium throws when the tag doesn't match. that is the expected
  // signal for a wrong key or changed data, so we turn it into a failure.
  try {
    const plainBytes = useSodium().crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      parts.ciphertext,
      associatedData,
      parts.nonce,
      encryptionKey,
    );
    return succeed(bytesToString(plainBytes));
  } catch {
    return fail("tampered-or-wrong-key");
  }
}
