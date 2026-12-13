import type { DepartmentKey } from "./crypto-types";
import { derivePurposeKey } from "./derive-purpose-key";
import { bytesToText } from "./text-encoding";

// when the hod recovers on a new computer, the server has to be sure they
// really unlocked the department key, but the server must never see the key.
//
// so the device sends a "proof" made from the department key. the server
// stored a hash of the same proof at setup, and only approves the device
// if they match. the proof is its own purpose key, so it reveals nothing
// about the department key itself.
export function makeRecoveryProof(departmentKey: DepartmentKey): string {
  return bytesToText(derivePurposeKey(departmentKey, "prove-recovery"));
}
