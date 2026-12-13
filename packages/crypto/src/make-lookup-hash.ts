import type { DepartmentKey, LookupHash, ServerKey } from "./crypto-types";
import { derivePurposeKey } from "./derive-purpose-key";
import { useSodium } from "./prepare-crypto";
import { bytesToText, stringToBytes } from "./text-encoding";

// encrypted values look different every time, so the database can't tell
// that two rows hold the same reg number. a lookup hash fixes that: the
// same value always gives the same hash, but the hash can't be reversed
// and can't be recomputed without the key.
//
// we use it to find a student by reg number, an account by email, and so
// on, without the database ever seeing the value itself.

export type LookupKind = "reg-number" | "email" | "course-code" | "entry-session" | "semester";

// the caller must clean the value first (e.g. trim and uppercase a reg
// number), otherwise "sen/2022/001" and "SEN/2022/001" would hash differently
export function makeLookupHash(mainKey: DepartmentKey | ServerKey, kind: LookupKind, cleanedValue: string): LookupHash {
  const sodium = useSodium();
  const lookupKey = derivePurposeKey(mainKey, "make-lookups");
  // the kind is mixed in, so the same text as an email and as a reg number
  // gives two unrelated hashes
  const hash = sodium.crypto_generichash(32, stringToBytes(`${kind}:${cleanedValue}`), lookupKey);
  return bytesToText(hash) as LookupHash;
}
