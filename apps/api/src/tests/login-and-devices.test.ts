import {
  createDepartmentKey,
  createDeviceKeyPair,
  createRecoveryCode,
  lockWithRecoveryCode,
  makeRecoveryProof,
  openSharedDepartmentKey,
  shareDepartmentKey,
  unlockWithRecoveryCode,
  type DepartmentKey,
  type DeviceKeyPair,
  type DevicePublicKey,
  type RecoveryCode,
  type RecoveryLockedKey,
  type SharedDepartmentKey,
} from "@sentportal/crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountsTable } from "../database/tables/accounts-table";
import { createTestApi, type TestApi } from "./test-api";

// walks through the whole first-use story against a real database:
// the hod logs in and sets up, an advisor's device waits and gets approved,
// a device gets revoked, and the hod recovers on a new computer.

let api: TestApi;
let advisorAccountId: string;

const hodEmail = "hod@example.com";
const advisorEmail = "advisor@example.com";

// logs in with a fresh code and returns the session
function logIn(email: string, device: DeviceKeyPair, deviceName?: string) {
  return api.logIn(email, device.publicKey, deviceName);
}

beforeAll(async () => {
  api = await createTestApi();
  await api.addAccount("hod", hodEmail, "Test HOD");
  advisorAccountId = await api.addAccount("advisor", advisorEmail, "Test Advisor");
});

afterAll(async () => {
  await api.close();
});

describe("login codes", () => {
  it("says failed and sends nothing for an email the hod hasn't added", async () => {
    const before = api.sentEmails.length;
    expect(await api.call("requestLoginCode", { email: "stranger@example.com" })).toEqual({ ok: false, reason: "failed" });
    expect(await api.call("requestLoginCode", { email: "not an email" })).toEqual({ ok: false, reason: "failed" });
    expect(api.sentEmails.length).toBe(before);
  });

  it("refuses a wrong code, then locks the code after five wrong tries", async () => {
    await api.call("requestLoginCode", { email: advisorEmail });
    const device = { publicKey: createDeviceKeyPair().publicKey, name: "x", platform: "darwin" };
    const wrong = await api.call("verifyLoginCode", { email: advisorEmail, code: "000000", device });
    // a one in a million chance the real code is 000000; the test tolerates that
    if (api.lastCodeSentTo(advisorEmail) !== "000000") {
      expect(wrong).toEqual({ ok: false, reason: "wrong-code" });
      for (let attempt = 0; attempt < 4; attempt += 1) {
        await api.call("verifyLoginCode", { email: advisorEmail, code: "000000", device });
      }
      const afterLockout = await api.call("verifyLoginCode", {
        email: advisorEmail,
        code: api.lastCodeSentTo(advisorEmail),
        device,
      });
      expect(afterLockout).toEqual({ ok: false, reason: "too-many-attempts" });
    }
  });

  it("only lets a code be used once", async () => {
    const device = createDeviceKeyPair();
    await api.call("requestLoginCode", { email: advisorEmail });
    const code = api.lastCodeSentTo(advisorEmail);
    const details = { publicKey: device.publicKey, name: "x", platform: "darwin" };
    expect((await api.call("verifyLoginCode", { email: advisorEmail, code, device: details })).ok).toBe(true);
    expect(await api.call("verifyLoginCode", { email: advisorEmail, code, device: details })).toEqual({
      ok: false,
      reason: "code-expired",
    });
  });

  it("rejects a malformed request", async () => {
    expect(await api.call("verifyLoginCode", { email: hodEmail, code: "12" })).toEqual({ ok: false, reason: "invalid-request" });
  });
});

describe("first setup, device approval and recovery", () => {
  // these are filled in step by step as the story goes on
  let departmentKey: DepartmentKey;
  let hodDevice: DeviceKeyPair;
  let advisorDevice: DeviceKeyPair;
  let recoveryCode: RecoveryCode;
  let hodToken = "";
  let advisorToken = "";

  it("lets the hod log in on a waiting device before setup", async () => {
    hodDevice = createDeviceKeyPair();
    const session = await logIn(hodEmail, hodDevice, "HOD office PC");
    hodToken = session.sessionToken;
    expect(session.device.status).toBe("waiting");

    const me = await api.call("whoAmI", {}, hodToken);
    expect(me.ok && me.value.departmentState).toBe("needs-setup");
    // a waiting device can't do hod work yet
    expect(await api.call("listDevices", {}, hodToken)).toEqual({ ok: false, reason: "device-not-approved" });
  });

  it("sets up the department once, and only once", async () => {
    departmentKey = createDepartmentKey();
    recoveryCode = createRecoveryCode();

    const setup = await api.call(
      "setUpDepartment",
      {
        sharedDepartmentKey: shareDepartmentKey(departmentKey, hodDevice.publicKey),
        recoveryLockedKey: lockWithRecoveryCode(departmentKey, recoveryCode),
        recoveryProof: makeRecoveryProof(departmentKey),
      },
      hodToken,
    );
    expect(setup).toEqual({ ok: true, value: { keyVersion: 1 } });

    const again = await api.call(
      "setUpDepartment",
      { sharedDepartmentKey: "x", recoveryLockedKey: "x", recoveryProof: "x" },
      hodToken,
    );
    expect(again).toEqual({ ok: false, reason: "already-set-up" });
  });

  it("gives the hod's device the department key, which only it can open", async () => {
    const me = await api.call("whoAmI", {}, hodToken);
    if (!me.ok || !me.value.sharedDepartmentKey) throw new Error("expected a shared key");
    const opened = openSharedDepartmentKey(
      me.value.sharedDepartmentKey as SharedDepartmentKey,
      hodDevice.publicKey,
      hodDevice.privateKey,
    );
    expect(opened.ok && Array.from(opened.value)).toEqual(Array.from(departmentKey));
  });

  it("keeps an advisor's new device waiting, and out of hod work", async () => {
    advisorDevice = createDeviceKeyPair();
    const session = await logIn(advisorEmail, advisorDevice, "Advisor laptop");
    advisorToken = session.sessionToken;
    expect(session.device.status).toBe("waiting");

    const me = await api.call("whoAmI", {}, advisorToken);
    expect(me.ok && me.value.sharedDepartmentKey).toBeNull();
    expect(await api.call("listDevices", {}, advisorToken)).toEqual({ ok: false, reason: "device-not-approved" });
    expect(
      await api.call("setUpDepartment", { sharedDepartmentKey: "x", recoveryLockedKey: "x", recoveryProof: "x" }, advisorToken),
    ).toEqual({ ok: false, reason: "only-the-hod" });
  });

  it("shows the hod the waiting device with readable details", async () => {
    const list = await api.call("listDevices", {}, hodToken);
    if (!list.ok) throw new Error(list.reason);
    const waiting = list.value.devices.find((device) => device.name === "Advisor laptop");
    expect(waiting).toMatchObject({ status: "waiting", accountEmail: advisorEmail, accountName: "Test Advisor" });
  });

  it("approves the advisor's device, which can then open the key", async () => {
    const list = await api.call("listDevices", {}, hodToken);
    if (!list.ok) throw new Error(list.reason);
    const waiting = list.value.devices.find((device) => device.publicKey === advisorDevice.publicKey);
    if (!waiting) throw new Error("advisor device not listed");

    const approved = await api.call(
      "approveDevice",
      { deviceId: waiting.id, sharedDepartmentKey: shareDepartmentKey(departmentKey, waiting.publicKey as DevicePublicKey) },
      hodToken,
    );
    expect(approved).toEqual({ ok: true, value: { approved: true } });
    expect(await api.call("approveDevice", { deviceId: waiting.id, sharedDepartmentKey: "x" }, hodToken)).toEqual({
      ok: false,
      reason: "not-waiting",
    });

    const me = await api.call("whoAmI", {}, advisorToken);
    if (!me.ok || !me.value.sharedDepartmentKey) throw new Error("expected a shared key");
    const opened = openSharedDepartmentKey(
      me.value.sharedDepartmentKey as SharedDepartmentKey,
      advisorDevice.publicKey,
      advisorDevice.privateKey,
    );
    expect(opened.ok && Array.from(opened.value)).toEqual(Array.from(departmentKey));
  });

  it("revokes a device: its session ends and it can't log in again", async () => {
    const list = await api.call("listDevices", {}, hodToken);
    if (!list.ok) throw new Error(list.reason);
    const advisorDeviceRow = list.value.devices.find((device) => device.publicKey === advisorDevice.publicKey);
    const hodDeviceRow = list.value.devices.find((device) => device.publicKey === hodDevice.publicKey);
    if (!advisorDeviceRow || !hodDeviceRow) throw new Error("devices not listed");

    expect(await api.call("revokeDevice", { deviceId: hodDeviceRow.id }, hodToken)).toEqual({
      ok: false,
      reason: "cannot-revoke-this-device",
    });
    expect(await api.call("revokeDevice", { deviceId: advisorDeviceRow.id }, hodToken)).toEqual({
      ok: true,
      value: { revoked: true },
    });

    expect(await api.call("whoAmI", {}, advisorToken)).toEqual({ ok: false, reason: "not-logged-in" });

    await api.call("requestLoginCode", { email: advisorEmail });
    const again = await api.call("verifyLoginCode", {
      email: advisorEmail,
      code: api.lastCodeSentTo(advisorEmail),
      device: { publicKey: advisorDevice.publicKey, name: "Advisor laptop", platform: "darwin" },
    });
    expect(again).toEqual({ ok: false, reason: "device-rejected" });
  });

  it("lets the hod recover on a new computer with the recovery code", async () => {
    const newComputer = createDeviceKeyPair();
    const session = await logIn(hodEmail, newComputer, "HOD new laptop");
    expect(session.device.status).toBe("waiting");

    const locked = await api.call("getRecoveryLockedKey", {}, session.sessionToken);
    if (!locked.ok) throw new Error(locked.reason);
    const unlocked = unlockWithRecoveryCode(locked.value.recoveryLockedKey as RecoveryLockedKey, recoveryCode);
    if (!unlocked.ok) throw new Error(unlocked.reason);

    expect(
      await api.call(
        "recoverThisDevice",
        { recoveryProof: makeRecoveryProof(createDepartmentKey()), sharedDepartmentKey: "x" },
        session.sessionToken,
      ),
    ).toEqual({ ok: false, reason: "wrong-proof" });

    const recovered = await api.call(
      "recoverThisDevice",
      {
        recoveryProof: makeRecoveryProof(unlocked.value),
        sharedDepartmentKey: shareDepartmentKey(unlocked.value, newComputer.publicKey),
      },
      session.sessionToken,
    );
    expect(recovered).toEqual({ ok: true, value: { approved: true } });

    const me = await api.call("whoAmI", {}, session.sessionToken);
    expect(me.ok && me.value.device.status).toBe("approved");
  });

  it("locks out a deactivated account on its very next request", async () => {
    const device = createDeviceKeyPair();
    const session = await logIn(advisorEmail, device);
    await api.tools.database.update(accountsTable).set({ isActive: false }).where(eq(accountsTable.id, advisorAccountId));
    expect(await api.call("whoAmI", {}, session.sessionToken)).toEqual({ ok: false, reason: "account-deactivated" });
    expect(await api.call("requestLoginCode", { email: advisorEmail })).toEqual({ ok: false, reason: "failed" });
  });

  it("stores no readable emails or names in the database", async () => {
    const rows = await api.tools.database.select().from(accountsTable);
    for (const row of rows) {
      const stored = JSON.stringify(row);
      expect(stored).not.toContain("example.com");
      expect(stored).not.toContain("Test");
    }
  });
});
