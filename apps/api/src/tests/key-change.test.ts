import {
  createDataLocker,
  createDepartmentKey,
  createRecoveryCode,
  lockWithRecoveryCode,
  makeLookupHash,
  makeRecoveryProof,
  type EncryptedValue,
} from "@sentportal/crypto";
import { apiRoutes, keyChangeTables } from "@sentportal/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, type TestApi } from "./test-api";
import { setUpTestDepartment, type TestDepartment } from "./test-department";

// changing the department key: the department closes while it runs, every
// value has to be on the new key before it can finish, and every device
// gets the new key at the end

let api: TestApi;
let department: TestDepartment;
let adaToken = "";
let cohortId = "";

beforeAll(async () => {
  api = await createTestApi();
  department = await setUpTestDepartment(api);
  adaToken = (await department.addApprovedAdvisor("ada@example.com", "Ada Obi")).token;
  const cohort = department.newClass("2022/2023");
  cohortId = cohort.cohortId;
  const added = await api.call("addClass", cohort, department.hodToken);
  if (!added.ok) throw new Error(added.reason);
  newKey = createDepartmentKey();
});

afterAll(async () => {
  await api.close();
});

let newKey: ReturnType<typeof createDepartmentKey>;
const both = () => createDataLocker([{ version: 1, key: department.departmentKey }, { version: 2, key: newKey }]);

describe("changing the department key", () => {
  it("only lets the hod start it, for the next version and every approved device", async () => {
    const devices = await api.call("listDevices", {}, department.hodToken);
    if (!devices.ok) throw new Error(devices.reason);
    const approved = devices.value.devices.filter((device) => device.status === "approved");
    expect(approved).toHaveLength(2);
    const sharedKeys = approved.map((device) => ({ deviceId: device.id, sharedDepartmentKey: `sealed-for-${device.id}` }));

    expect(await api.call("startKeyChange", { toVersion: 2, sharedKeys }, adaToken)).toEqual({ ok: false, reason: "not-allowed" });
    expect(await api.call("startKeyChange", { toVersion: 3, sharedKeys }, department.hodToken)).toEqual({ ok: false, reason: "wrong-version" });
    expect(await api.call("startKeyChange", { toVersion: 2, sharedKeys: sharedKeys.slice(0, 1) }, department.hodToken)).toEqual({
      ok: false,
      reason: "devices-changed",
    });
    expect(await api.call("startKeyChange", { toVersion: 2, sharedKeys }, department.hodToken)).toEqual({ ok: true, value: { started: true } });
    expect(await api.call("startKeyChange", { toVersion: 2, sharedKeys }, department.hodToken)).toEqual({ ok: false, reason: "already-changing" });
  });

  it("closes the department to everything else while it runs", async () => {
    expect(await api.call("listClasses", {}, adaToken)).toEqual({ ok: false, reason: "key-being-changed" });
    expect(await api.call("listClasses", {}, department.hodToken)).toEqual({ ok: false, reason: "key-being-changed" });
    const adaSees = await api.call("whoAmI", {}, adaToken);
    expect(adaSees.ok && adaSees.value.keyChange).toEqual({ toVersion: 2, sharedNewKey: null });
    const hodSees = await api.call("whoAmI", {}, department.hodToken);
    expect(hodSees.ok && hodSees.value.keyChange?.sharedNewKey).toMatch(/^sealed-for-/);
  });

  it("can't finish while a value is still on the old key", async () => {
    const finished = await api.call(
      "finishKeyChange",
      { recoveryLockedKey: lockWithRecoveryCode(newKey, createRecoveryCode()), recoveryProof: makeRecoveryProof(newKey) },
      department.hodToken,
    );
    expect(finished).toEqual({ ok: false, reason: "values-left" });
  });

  it("refuses values that aren't on the new key, and fields it doesn't know", async () => {
    const old = department.locker.encryptText("2022/2023", { table: "cohorts", rowId: cohortId, field: "entry-session" });
    expect(
      await api.call("writeForKeyChange", { table: "cohorts", rows: [{ id: cohortId, values: { "entry-session": old }, lookup: null }] }, department.hodToken),
    ).toEqual({ ok: false, reason: "not-the-new-key" });
    expect(
      await api.call("writeForKeyChange", { table: "cohorts", rows: [{ id: cohortId, values: { name: old }, lookup: null }] }, department.hodToken),
    ).toEqual({ ok: false, reason: "unknown-field" });
  });

  it("reads every table, takes the values back on the new key, then finishes", async () => {
    const locker = both();
    for (const table of keyChangeTables) {
      let afterId: string | null = null;
      do {
        const page: Awaited<ReturnType<typeof api.call<"readForKeyChange">>> = await api.call("readForKeyChange", { table, afterId }, department.hodToken);
        if (!page.ok) throw new Error(page.reason);
        const rows = page.value.rows.map((row) => {
          const values: Record<string, string | null> = {};
          for (const [field, value] of Object.entries(row.values)) {
            if (value === null) continue;
            const plain = locker.decryptText(value as EncryptedValue, { table, rowId: row.id, field });
            if (!plain.ok) throw new Error(`${table} ${field}: ${plain.reason}`);
            values[field] = locker.encryptText(plain.value, { table, rowId: row.id, field });
          }
          const lookup = table === "cohorts" ? makeLookupHash(newKey, "entry-session", "2022/2023") : null;
          return { id: row.id, values, lookup };
        });
        if (rows.length > 0) {
          const written = await api.call("writeForKeyChange", { table, rows }, department.hodToken);
          if (!written.ok) throw new Error(written.reason);
        }
        afterId = page.value.nextAfterId;
      } while (afterId !== null);
    }

    const finished = await api.call(
      "finishKeyChange",
      { recoveryLockedKey: lockWithRecoveryCode(newKey, createRecoveryCode()), recoveryProof: makeRecoveryProof(newKey) },
      department.hodToken,
    );
    expect(finished).toEqual({ ok: true, value: { keyVersion: 2 } });

    const adaSees = await api.call("whoAmI", {}, adaToken);
    expect(adaSees.ok && adaSees.value).toMatchObject({ keyVersion: 2, keyChange: null });
    expect(adaSees.ok && adaSees.value.sharedDepartmentKey).toMatch(/^sealed-for-/);

    const classes = await api.call("listClasses", {}, department.hodToken);
    expect(classes.ok).toBe(true);
    const newLocker = createDataLocker([{ version: 2, key: newKey }]);
    const stored = classes.ok ? classes.value.cohorts.find((each) => each.id === cohortId) : undefined;
    const entry = newLocker.decryptText(stored?.encryptedEntrySession as EncryptedValue, { table: "cohorts", rowId: cohortId, field: "entry-session" });
    expect(entry).toEqual({ ok: true, value: "2022/2023" });
  });

  it("refuses an app still holding the old key", async () => {
    const send = (version: string) =>
      api.app.request(apiRoutes.listClasses.path, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${adaToken}`, "x-key-version": version },
        body: "{}",
      });
    expect(await (await send("1")).json()).toEqual({ ok: false, reason: "key-changed" });
    expect(((await (await send("2")).json()) as { ok: boolean }).ok).toBe(true);
  });
});
