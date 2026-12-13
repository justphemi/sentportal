import { randomUUID } from "node:crypto";
import {
  createDataLocker,
  createDepartmentKey,
  createDeviceKeyPair,
  createRecoveryCode,
  lockWithRecoveryCode,
  makeLookupHash,
  makeRecoveryProof,
  shareDepartmentKey,
  type DataLocker,
  type DepartmentKey,
  type DevicePublicKey,
} from "@sentportal/crypto";
import { readSessionName, type NewCohort } from "@sentportal/shared";
import type { TestApi } from "./test-api";

// a set up department for tests that need one: the hod logged in on an
// approved computer, and the department key the hod's app would hold

export type TestDepartment = {
  readonly departmentKey: DepartmentKey;
  readonly locker: DataLocker;
  readonly hodToken: string;
  // a class, encrypted the way the hod's app encrypts it
  newClass(entrySession: string): NewCohort;
  // adds an advisor, logs them in and approves their computer
  addApprovedAdvisor(email: string, name: string): Promise<{ advisorId: string; token: string; devicePublicKey: string }>;
};

export async function setUpTestDepartment(api: TestApi, hodEmail = "hod@example.com"): Promise<TestDepartment> {
  await api.addAccount("hod", hodEmail, "Test HOD");
  const departmentKey = createDepartmentKey();
  const locker = createDataLocker([{ version: 1, key: departmentKey }]);
  const hodDevice = createDeviceKeyPair();
  const hodToken = (await api.logIn(hodEmail, hodDevice.publicKey)).sessionToken;
  const setup = await api.call(
    "setUpDepartment",
    {
      sharedDepartmentKey: shareDepartmentKey(departmentKey, hodDevice.publicKey),
      recoveryLockedKey: lockWithRecoveryCode(departmentKey, createRecoveryCode()),
      recoveryProof: makeRecoveryProof(departmentKey),
    },
    hodToken,
  );
  if (!setup.ok) throw new Error(`setup failed: ${setup.reason}`);

  return {
    departmentKey,
    locker,
    hodToken,

    newClass(entrySession) {
      const session = readSessionName(entrySession);
      if (!session) throw new Error(`not a session: ${entrySession}`);
      const cohortId = randomUUID();
      return {
        cohortId,
        entrySessionLookup: makeLookupHash(departmentKey, "entry-session", session),
        encryptedEntrySession: locker.encryptText(session, { table: "cohorts", rowId: cohortId, field: "entry-session" }),
      };
    },

    async addApprovedAdvisor(email, name) {
      const added = await api.call("addAdvisor", { email, name }, hodToken);
      if (!added.ok) throw new Error(`could not add advisor: ${added.reason}`);
      const device = createDeviceKeyPair();
      const login = await api.logIn(email, device.publicKey);
      const approved = await api.call(
        "approveDevice",
        { deviceId: login.device.id, sharedDepartmentKey: shareDepartmentKey(departmentKey, device.publicKey as DevicePublicKey) },
        hodToken,
      );
      if (!approved.ok) throw new Error(`could not approve: ${approved.reason}`);
      return { advisorId: added.value.advisorId, token: login.sessionToken, devicePublicKey: device.publicKey };
    },
  };
}
