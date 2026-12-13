import type { DepartmentKey, PurposeKey, ServerKey } from "./crypto-types";
import { useSodium } from "./prepare-crypto";

// we never use a main key directly. instead we make a separate key for
// each job from it (encrypting, lookups, recovery proof...). if one of
// those keys were ever exposed, the others would stay safe.
//
// libsodium's key derivation (blake2b) does this: the same main key and
// the same purpose always give the same purpose key, and nobody can work
// backwards from a purpose key to the main key.

export type KeyPurpose = "encrypt-data" | "make-lookups" | "prove-recovery" | "hash-secrets";

// each purpose has a fixed number. never change or reuse these numbers,
// or existing data will stop decrypting.
const purposeNumbers: Record<KeyPurpose, number> = {
  "encrypt-data": 1,
  "make-lookups": 2,
  "prove-recovery": 3,
  "hash-secrets": 4,
};

// libsodium requires exactly 8 characters here
const appContext = "sntportl";

// makes the key for one purpose from a main key
export function derivePurposeKey(mainKey: DepartmentKey | ServerKey, purpose: KeyPurpose): PurposeKey {
  const sodium = useSodium();
  return sodium.crypto_kdf_derive_from_key(
    sodium.crypto_kdf_KEYBYTES,
    purposeNumbers[purpose],
    appContext,
    mainKey,
  ) as PurposeKey;
}
