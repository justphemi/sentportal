import {
  createDataLocker,
  createDepartmentKey,
  createRecoveryCode,
  formatRecoveryCode,
  lockWithRecoveryCode,
  makeRecoveryProof,
  openSharedDepartmentKey,
  shareDepartmentKey,
  type DepartmentKey,
  type DevicePublicKey,
  type SharedDepartmentKey,
} from "@sentportal/crypto";
import { fail, keyChangeTables, succeed, type KeyChangeRow, type Result } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import { heldDepartmentKey, holdDepartmentKey } from "../main/department-key-holder";
import { loadDeviceIdentity } from "../main/device-identity";
import { encryptRowAgain } from "./encrypt-row-again";

// changes the department key, on the hod's computer:
//   1. make a new key and seal it for every approved device (or, if a
//      change was started and not finished, open the new key from then)
//   2. read every encrypted value, lock it again with the new key, send it back
//   3. lock the new key with a new recovery code, and finish
// the server only ever sees encrypted values and sealed keys. until the
// last step every device still has the old key, so stopping halfway loses
// nothing: running it again carries on with the same new key.

// keeps each save well under the server's 2 mb limit
const mostBytesPerSave = 1_400_000;

async function newKeyToUse(oldVersion: number): Promise<Result<{ newKey: DepartmentKey; toVersion: number }, string>> {
  const who = await callApi("whoAmI", {});
  if (!who.ok) return who;

  const underWay = who.value.keyChange;
  if (underWay) {
    if (!underWay.sharedNewKey) return fail("cannot-open-department-key");
    const identity = await loadDeviceIdentity();
    const opened = openSharedDepartmentKey(underWay.sharedNewKey as SharedDepartmentKey, identity.publicKey, identity.privateKey);
    return opened.ok ? succeed({ newKey: opened.value, toVersion: underWay.toVersion }) : fail("cannot-open-department-key");
  }

  const devices = await callApi("listDevices", {});
  if (!devices.ok) return devices;
  const newKey = createDepartmentKey();
  const toVersion = oldVersion + 1;
  const sharedKeys = devices.value.devices
    .filter((device) => device.status === "approved")
    .map((device) => ({ deviceId: device.id, sharedDepartmentKey: shareDepartmentKey(newKey, device.publicKey as DevicePublicKey) }));
  const started = await callApi("startKeyChange", { toVersion, sharedKeys });
  return started.ok ? succeed({ newKey, toVersion }) : started;
}

export async function changeDepartmentKey(): Promise<Result<{ recoveryCode: string }, string>> {
  const held = heldDepartmentKey();
  if (!held) return fail("not-unlocked");

  const chosen = await newKeyToUse(held.keyVersion);
  if (!chosen.ok) return chosen;
  const { newKey, toVersion } = chosen.value;
  const locker = createDataLocker([
    { version: held.keyVersion, key: held.departmentKey },
    { version: toVersion, key: newKey },
  ]);

  for (const table of keyChangeTables) {
    let afterId: string | null = null;
    do {
      const page: Awaited<ReturnType<typeof callApi<"readForKeyChange">>> = await callApi("readForKeyChange", { table, afterId });
      if (!page.ok) return page;

      let batch: KeyChangeRow[] = [];
      let batchBytes = 0;
      const send = async () => {
        if (batch.length === 0) return succeed(null);
        const written = await callApi("writeForKeyChange", { table, rows: batch });
        batch = [];
        batchBytes = 0;
        return written.ok ? succeed(null) : written;
      };

      for (const row of page.value.rows) {
        const again = encryptRowAgain(locker, newKey, table, row);
        if (!again.ok) return fail("unreadable-value");
        const bytes = JSON.stringify(again.row).length;
        if (batchBytes + bytes > mostBytesPerSave) {
          const sent = await send();
          if (!sent.ok) return sent;
        }
        batch.push(again.row);
        batchBytes += bytes;
      }
      const sent = await send();
      if (!sent.ok) return sent;
      afterId = page.value.nextAfterId;
    } while (afterId !== null);
  }

  const recoveryCode = createRecoveryCode();
  const finished = await callApi("finishKeyChange", {
    recoveryLockedKey: lockWithRecoveryCode(newKey, recoveryCode),
    recoveryProof: makeRecoveryProof(newKey),
  });
  if (!finished.ok) return finished;

  holdDepartmentKey(newKey, toVersion);
  return succeed({ recoveryCode: formatRecoveryCode(recoveryCode) });
}

// whether a change was started and not finished, so the hod can finish it
export async function keyChangeIsUnderWay(): Promise<Result<boolean, string>> {
  const who = await callApi("whoAmI", {});
  return who.ok ? succeed(who.value.keyChange !== null) : who;
}
