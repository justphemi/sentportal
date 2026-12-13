import type { SecretHash, ServerKey } from "./crypto-types";
import { derivePurposeKey } from "./derive-purpose-key";
import { useSodium } from "./prepare-crypto";
import { bytesToText, stringToBytes, textToBytes } from "./text-encoding";

// login codes, session tokens and recovery proofs are never stored as they
// are. the server keeps only a keyed hash, so a copy of the database can't
// be used to log in.

const loginCodeDigits = 6;

// makes a random six digit login code, e.g. "042917".
// randombytes_uniform avoids the small bias you'd get from random % 1000000.
export function createLoginCode(): string {
  const number = useSodium().randombytes_uniform(10 ** loginCodeDigits);
  return number.toString().padStart(loginCodeDigits, "0");
}

// makes a long random session token (256 bits)
export function createSessionToken(): string {
  return bytesToText(useSodium().randombytes_buf(32));
}

// hashes a secret with the server key. the same secret always gives the
// same hash, so a token can be looked up by its hash.
export function hashSecret(serverKey: ServerKey, secret: string): SecretHash {
  const sodium = useSodium();
  const hashingKey = derivePurposeKey(serverKey, "hash-secrets");
  return bytesToText(sodium.crypto_generichash(32, stringToBytes(secret), hashingKey)) as SecretHash;
}

// compares two hashes in constant time, so how long the check takes
// can't leak how many characters were right
export function hashesMatch(first: SecretHash, second: SecretHash): boolean {
  const firstBytes = textToBytes(first);
  const secondBytes = textToBytes(second);
  if (!firstBytes || !secondBytes || firstBytes.length !== secondBytes.length) {
    return false;
  }
  return useSodium().memcmp(firstBytes, secondBytes);
}
