import { fail, succeed, type Result } from "@sentportal/shared";
import { asDepartmentKey } from "./create-main-keys";
import type { DepartmentKey, RecoveryCode, RecoveryLockedKey } from "./crypto-types";
import { useSodium } from "./prepare-crypto";
import { bytesToText, stringToBytes, textToBytes } from "./text-encoding";

// a copy of the department key is kept on the server locked with the
// recovery code, so the hod can get back in on a new computer if every
// approved device is lost.
//
// the recovery code is turned into a key with argon2id, which is built to
// make guessing slow and memory hungry. the department key is then
// encrypted with that key using xchacha20-poly1305.
//
// stored layout: [ version : 1 ][ salt : 16 ][ nonce : 24 ][ ciphertext + tag ]

const lockVersion = 1;
const saltLength = 16;
const nonceLength = 24;
const associatedData = "sentportal|recovery-lock|v1";

// turns the recovery code and a salt into a 32 byte key
function keyFromRecoveryCode(code: RecoveryCode, salt: Uint8Array): Uint8Array {
  const sodium = useSodium();
  return sodium.crypto_pwhash(
    sodium.crypto_aead_xchacha20poly1305_ietf_KEYBYTES,
    code,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_MODERATE,
    sodium.crypto_pwhash_MEMLIMIT_MODERATE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );
}

// locks the department key with the recovery code. runs on the hod's computer at setup.
export function lockWithRecoveryCode(departmentKey: DepartmentKey, code: RecoveryCode): RecoveryLockedKey {
  const sodium = useSodium();
  const salt = sodium.randombytes_buf(saltLength);
  const nonce = sodium.randombytes_buf(nonceLength);
  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    departmentKey,
    stringToBytes(associatedData),
    null,
    nonce,
    keyFromRecoveryCode(code, salt),
  );

  const stored = new Uint8Array(1 + saltLength + nonceLength + ciphertext.length);
  stored[0] = lockVersion;
  stored.set(salt, 1);
  stored.set(nonce, 1 + saltLength);
  stored.set(ciphertext, 1 + saltLength + nonceLength);
  return bytesToText(stored) as RecoveryLockedKey;
}

// unlocks the department key with a recovery code typed by the hod.
// a wrong code fails cleanly.
export function unlockWithRecoveryCode(
  locked: RecoveryLockedKey,
  code: RecoveryCode,
): Result<DepartmentKey, "unreadable" | "wrong-code"> {
  const stored = textToBytes(locked);
  if (!stored || stored.length <= 1 + saltLength + nonceLength || stored[0] !== lockVersion) {
    return fail("unreadable");
  }

  const salt = stored.slice(1, 1 + saltLength);
  const nonce = stored.slice(1 + saltLength, 1 + saltLength + nonceLength);
  const ciphertext = stored.slice(1 + saltLength + nonceLength);

  try {
    const opened = useSodium().crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      ciphertext,
      stringToBytes(associatedData),
      nonce,
      keyFromRecoveryCode(code, salt),
    );
    const departmentKey = asDepartmentKey(opened);
    return departmentKey ? succeed(departmentKey) : fail("unreadable");
  } catch {
    return fail("wrong-code");
  }
}
