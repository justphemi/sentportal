import type { EncryptedValue, PurposeKey } from "./crypto-types";
import { buildHeader, joinEncryptedValue, nonceLength } from "./encrypted-value-format";
import { useSodium } from "./prepare-crypto";
import { bytesToText, stringToBytes } from "./text-encoding";
import { locationToBytes, type ValueLocation } from "./value-location";

// encrypts one piece of text with xchacha20-poly1305.
//
// - a fresh random 24 byte nonce is used every time, so encrypting the same
//   grade twice gives two completely different results
// - the header (versions + nonce) and the value's location are bound in as
//   associated data, so neither can be changed without the tag failing
export function encryptText(
  encryptionKey: PurposeKey,
  keyVersion: number,
  plainText: string,
  location: ValueLocation,
): EncryptedValue {
  const sodium = useSodium();
  const nonce = sodium.randombytes_buf(nonceLength);
  const header = buildHeader(keyVersion, nonce);
  const associatedData = joinEncryptedValue(header, locationToBytes(location));

  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    stringToBytes(plainText),
    associatedData,
    null,
    nonce,
    encryptionKey,
  );

  return bytesToText(joinEncryptedValue(header, ciphertext)) as EncryptedValue;
}
