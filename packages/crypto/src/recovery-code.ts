import type { RecoveryCode } from "./crypto-types";
import { useSodium } from "./prepare-crypto";

// the recovery code is 128 random bits written in crockford base32:
// digits and capital letters, without I, L, O and U, so it can't be
// misread when typed back from a printed sheet. it is shown in groups
// of four, e.g. "7K3M-QF2P-0D9X-...".

const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const randomByteCount = 16;
// 128 bits at 5 bits per character
const characterCount = 26;
const groupSize = 4;

// makes a new recovery code for the hod to print
export function createRecoveryCode(): RecoveryCode {
  const bytes = useSodium().randombytes_buf(randomByteCount);

  // read the bytes 5 bits at a time and turn each group into a character
  let characters = "";
  let bitBuffer = 0;
  let bitsInBuffer = 0;
  for (const byte of bytes) {
    bitBuffer = (bitBuffer << 8) | byte;
    bitsInBuffer += 8;
    while (bitsInBuffer >= 5) {
      bitsInBuffer -= 5;
      characters += alphabet[(bitBuffer >> bitsInBuffer) & 31];
    }
  }
  // the last few leftover bits become one final character
  if (bitsInBuffer > 0) {
    characters += alphabet[(bitBuffer << (5 - bitsInBuffer)) & 31];
  }

  return characters as RecoveryCode;
}

// formats a code in groups of four for display and printing
export function formatRecoveryCode(code: RecoveryCode): string {
  const groups: string[] = [];
  for (let start = 0; start < code.length; start += groupSize) {
    groups.push(code.slice(start, start + groupSize));
  }
  return groups.join("-");
}

// cleans up a code the hod typed back in: ignores dashes, spaces and case,
// and accepts the letters people commonly type by mistake (O for 0, I or L for 1).
// returns null if what's left isn't a complete, valid code.
export function readTypedRecoveryCode(typed: string): RecoveryCode | null {
  const cleaned = typed
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replaceAll("O", "0")
    .replaceAll("I", "1")
    .replaceAll("L", "1");

  if (cleaned.length !== characterCount) {
    return null;
  }
  for (const character of cleaned) {
    if (!alphabet.includes(character)) {
      return null;
    }
  }
  return cleaned as RecoveryCode;
}
