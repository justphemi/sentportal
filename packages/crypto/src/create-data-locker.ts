import { fail, succeed, type Result } from "@sentportal/shared";
import type { z } from "zod";
import type { DepartmentKey, EncryptedValue, PurposeKey, ServerKey } from "./crypto-types";
import { decryptText, type DecryptFailure } from "./decrypt-text";
import { derivePurposeKey } from "./derive-purpose-key";
import { encryptText } from "./encrypt-text";
import type { ValueLocation } from "./value-location";

// a data locker is the everyday way to encrypt and decrypt.
// it works out the encryption keys once and keeps them, so encrypting or
// decrypting thousands of values doesn't repeat that work.

export type VersionedKey = {
  readonly version: number;
  readonly key: DepartmentKey | ServerKey;
};

export type DataLocker = {
  // the key version new values are encrypted with
  readonly currentKeyVersion: number;
  encryptText(plainText: string, location: ValueLocation): EncryptedValue;
  decryptText(stored: EncryptedValue, location: ValueLocation): Result<string, DecryptFailure>;
  // objects are stored as json, and checked against a schema when read back
  encryptJson(value: unknown, location: ValueLocation): EncryptedValue;
  decryptJson<Schema extends z.ZodType>(
    schema: Schema,
    stored: EncryptedValue,
    location: ValueLocation,
  ): Result<z.infer<Schema>, DecryptFailure | "unexpected-shape">;
};

// builds a locker from every key version we hold. the newest version is
// used for new values; older versions are only used to read old values.
export function createDataLocker(keys: readonly VersionedKey[]): DataLocker {
  const newest = keys.reduce<VersionedKey | undefined>(
    (best, candidate) => (!best || candidate.version > best.version ? candidate : best),
    undefined,
  );
  if (!newest) {
    throw new Error("a data locker needs at least one key");
  }

  const keysByVersion = new Map<number, PurposeKey>(
    keys.map((entry) => [entry.version, derivePurposeKey(entry.key, "encrypt-data")]),
  );
  const newestEncryptionKey = derivePurposeKey(newest.key, "encrypt-data");

  return {
    currentKeyVersion: newest.version,

    encryptText(plainText, location) {
      return encryptText(newestEncryptionKey, newest.version, plainText, location);
    },

    decryptText(stored, location) {
      return decryptText(keysByVersion, stored, location);
    },

    encryptJson(value, location) {
      return encryptText(newestEncryptionKey, newest.version, JSON.stringify(value), location);
    },

    decryptJson(schema, stored, location) {
      const decrypted = decryptText(keysByVersion, stored, location);
      if (!decrypted.ok) {
        return decrypted;
      }
      // json.parse can only fail here if the data was saved wrongly,
      // because the tag already proved nobody changed it since
      let parsed: unknown;
      try {
        parsed = JSON.parse(decrypted.value);
      } catch {
        return fail("unexpected-shape");
      }
      const checked = schema.safeParse(parsed);
      return checked.success ? succeed(checked.data) : fail("unexpected-shape");
    },
  };
}
