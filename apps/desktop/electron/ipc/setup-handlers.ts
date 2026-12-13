import {
  createDepartmentKey,
  createRecoveryCode,
  formatRecoveryCode,
  lockWithRecoveryCode,
  makeRecoveryProof,
  readTypedRecoveryCode,
  shareDepartmentKey,
  unlockWithRecoveryCode,
  type RecoveryLockedKey,
} from "@sentportal/crypto";
import { fail, succeed } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import { loadDeviceIdentity } from "../main/device-identity";
import { workOutAppState } from "../main/work-out-app-state";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// the hod's first-time setup, and recovery on a new computer
export function registerSetupHandlers(): void {
  // makes the department key and the recovery code here on this computer.
  // the server gets only: the key sealed for this device, the key locked
  // with the recovery code, and a proof it keeps a hash of. the plain key
  // and the recovery code never leave this computer.
  handleBridgeCall("setup.setUpDepartment", async () => {
    const identity = await loadDeviceIdentity();
    const departmentKey = createDepartmentKey();
    const recoveryCode = createRecoveryCode();

    const reply = await callApi("setUpDepartment", {
      sharedDepartmentKey: shareDepartmentKey(departmentKey, identity.publicKey),
      recoveryLockedKey: lockWithRecoveryCode(departmentKey, recoveryCode),
      recoveryProof: makeRecoveryProof(departmentKey),
    });
    // the key is wiped from memory here either way; on success this device
    // opens its own sealed copy, the same way any approved device does
    departmentKey.fill(0);
    if (!reply.ok) {
      return reply;
    }

    const state = await workOutAppState();
    if (!state.ok) {
      return state;
    }
    return succeed({ recoveryCode: formatRecoveryCode(recoveryCode) });
  });

  // unlocks the department key with the printed recovery code and approves
  // this computer. a wrong code is caught here, before anything is sent.
  handleBridgeCall("setup.recoverWithCode", async (typedCode: unknown) => {
    const recoveryCode = isText(typedCode, 100) ? readTypedRecoveryCode(typedCode) : null;
    if (!recoveryCode) {
      return fail("incomplete-recovery-code");
    }

    const locked = await callApi("getRecoveryLockedKey", {});
    if (!locked.ok) {
      return locked;
    }

    const unlocked = unlockWithRecoveryCode(locked.value.recoveryLockedKey as RecoveryLockedKey, recoveryCode);
    if (!unlocked.ok) {
      return fail(unlocked.reason === "wrong-code" ? "wrong-recovery-code" : "unreadable-recovery-key");
    }

    const identity = await loadDeviceIdentity();
    const reply = await callApi("recoverThisDevice", {
      recoveryProof: makeRecoveryProof(unlocked.value),
      sharedDepartmentKey: shareDepartmentKey(unlocked.value, identity.publicKey),
    });
    unlocked.value.fill(0);
    if (!reply.ok) {
      return reply;
    }
    return workOutAppState();
  });
}
