import { createDataLocker, type DataLocker, type DepartmentKey } from "@sentportal/crypto";
import { forgetImport } from "../class-list/class-list-import";
import { forgetResultImport } from "../result-sheet/result-sheet-import";
import { rememberRole } from "./signed-in-role";

// the unlocked department key lives only here, in the main process's memory,
// while someone is logged in on an approved device. it is never written to
// disk and never handed to the screens. logging out forgets it.

type Unlocked = {
  readonly departmentKey: DepartmentKey;
  readonly keyVersion: number;
  readonly locker: DataLocker;
};

let unlocked: Unlocked | null = null;

// keeps the key after it has been opened with this device's private key
export function holdDepartmentKey(departmentKey: DepartmentKey, keyVersion: number): void {
  unlocked = {
    departmentKey,
    keyVersion,
    locker: createDataLocker([{ version: keyVersion, key: departmentKey }]),
  };
}

// the unlocked key, or null if this device hasn't been unlocked yet
export function heldDepartmentKey(): Unlocked | null {
  return unlocked;
}

// forgets the key. the bytes are overwritten too, so they don't linger in memory.
// any class list or result sheet being imported is forgotten with it, since
// it holds student details.
export function forgetDepartmentKey(): void {
  forgetImport();
  forgetResultImport();
  unlocked?.departmentKey.fill(0);
  unlocked = null;
  rememberRole(null);
}
