import { randomUUID } from "node:crypto";
import {
  createDeviceKeyPair,
  shareDepartmentKey,
  type DataLocker,
  type DepartmentKey,
  type DeviceKeyPair,
  type DevicePublicKey,
  type EncryptedValue,
} from "@sentportal/crypto";
import type { NewCohort } from "@sentportal/shared";
import { sql } from "drizzle-orm";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createTestApi, type TestApi } from "./test-api";
import { setUpTestDepartment, type TestDepartment } from "./test-department";

// the hod's admin work against a real database: adding and changing
// advisors, deactivating them, classes, giving classes to advisors, and
// moving the department on to the next session.

let api: TestApi;
let department: TestDepartment;
let departmentKey: DepartmentKey;
let locker: DataLocker;
let hodToken = "";
let advisorToken = "";
let advisorId = "";
let secondAdvisorId = "";
let advisorDevice: DeviceKeyPair;

const hodEmail = "hod@example.com";
const advisorEmail = "ada@example.com";

// a class encrypted the way the hod's app encrypts it
function newClass(entrySession: string): NewCohort {
  return department.newClass(entrySession);
}

// the current session, encrypted the way the hod's app encrypts it
function encryptedSession(session: string): string {
  return locker.encryptText(session, { table: "department", rowId: "1", field: "current-session" });
}

beforeAll(async () => {
  api = await createTestApi();
  department = await setUpTestDepartment(api, hodEmail);
  departmentKey = department.departmentKey;
  locker = department.locker;
  hodToken = department.hodToken;
});

afterAll(async () => {
  await api.close();
});

describe("advisors", () => {
  it("adds an advisor who can then log in and be approved", async () => {
    const added = await api.call("addAdvisor", { email: " Ada@Example.com ", name: "Ada Obi" }, hodToken);
    if (!added.ok) throw new Error(added.reason);
    advisorId = added.value.advisorId;

    advisorDevice = createDeviceKeyPair();
    const login = await api.logIn(advisorEmail, advisorDevice.publicKey);
    advisorToken = login.sessionToken;
    const approved = await api.call(
      "approveDevice",
      {
        deviceId: login.device.id,
        sharedDepartmentKey: shareDepartmentKey(departmentKey, advisorDevice.publicKey as DevicePublicKey),
      },
      hodToken,
    );
    expect(approved.ok).toBe(true);

    const list = await api.call("listAdvisors", {}, hodToken);
    expect(list.ok && list.value.advisors).toEqual([
      expect.objectContaining({ id: advisorId, name: "Ada Obi", email: advisorEmail, isActive: true, cohortId: null }),
    ]);
  });

  it("refuses bad and duplicate emails", async () => {
    expect(await api.call("addAdvisor", { email: "not an email", name: "X" }, hodToken)).toEqual({
      ok: false,
      reason: "invalid-email",
    });
    expect(await api.call("addAdvisor", { email: advisorEmail, name: "Again" }, hodToken)).toEqual({
      ok: false,
      reason: "email-taken",
    });
    // the hod's email is taken too
    expect(await api.call("addAdvisor", { email: hodEmail, name: "Again" }, hodToken)).toEqual({
      ok: false,
      reason: "email-taken",
    });
    expect(await api.call("addAdvisor", { email: "x@example.com", name: "   " }, hodToken)).toEqual({
      ok: false,
      reason: "invalid-request",
    });
  });

  it("changes an advisor's name and email, but never to someone else's email", async () => {
    const second = await api.call("addAdvisor", { email: "ben@example.com", name: "Ben" }, hodToken);
    if (!second.ok) throw new Error(second.reason);
    secondAdvisorId = second.value.advisorId;

    expect(
      await api.call("changeAdvisor", { advisorId: secondAdvisorId, email: advisorEmail, name: "Ben" }, hodToken),
    ).toEqual({ ok: false, reason: "email-taken" });
    expect(
      await api.call("changeAdvisor", { advisorId: secondAdvisorId, email: "ben.eze@example.com", name: "Ben Eze" }, hodToken),
    ).toEqual({ ok: true, value: { changed: true } });

    // the old email no longer gets a code; the new one does
    const before = api.sentEmails.length;
    expect(await api.call("requestLoginCode", { email: "ben@example.com" })).toEqual({ ok: false, reason: "failed" });
    expect(api.sentEmails.length).toBe(before);
    expect((await api.call("requestLoginCode", { email: "ben.eze@example.com" })).ok).toBe(true);
  });

  it("never lets the advisor routes touch the hod's account", async () => {
    const me = await api.call("whoAmI", {}, hodToken);
    if (!me.ok) throw new Error(me.reason);
    const hodId = me.value.account.id;
    expect(await api.call("setAdvisorActive", { advisorId: hodId, isActive: false }, hodToken)).toEqual({
      ok: false,
      reason: "advisor-not-found",
    });
    expect(await api.call("changeAdvisor", { advisorId: hodId, email: "h@example.com", name: "H" }, hodToken)).toEqual({
      ok: false,
      reason: "advisor-not-found",
    });
  });

  it("keeps advisors out of the hod's admin routes", async () => {
    expect(await api.call("listAdvisors", {}, advisorToken)).toEqual({ ok: false, reason: "not-allowed" });
    expect(await api.call("addAdvisor", { email: "z@example.com", name: "Z" }, advisorToken)).toEqual({
      ok: false,
      reason: "not-allowed",
    });
    expect(await api.call("addClass", newClass("2030/2031"), advisorToken)).toEqual({ ok: false, reason: "not-allowed" });
  });
});

describe("the current session and classes", () => {
  let currentVersion = 0;
  let classOf2022 = "";

  it("starts with no current session and no classes", async () => {
    const list = await api.call("listClasses", {}, hodToken);
    expect(list).toEqual({ ok: true, value: { encryptedCurrentSession: null, sessionVersion: 0, cohorts: [] } });
  });

  it("sets the current session, refusing a change based on an old version", async () => {
    const set = await api.call(
      "setCurrentSession",
      { encryptedCurrentSession: encryptedSession("2025/2026"), expectedSessionVersion: 0 },
      hodToken,
    );
    expect(set).toEqual({ ok: true, value: { sessionVersion: 1 } });
    currentVersion = 1;

    const stale = await api.call(
      "setCurrentSession",
      { encryptedCurrentSession: encryptedSession("2024/2025"), expectedSessionVersion: 0 },
      hodToken,
    );
    expect(stale).toEqual({ ok: false, reason: "changed-elsewhere" });

    const list = await api.call("listClasses", {}, hodToken);
    if (!list.ok || !list.value.encryptedCurrentSession) throw new Error("no current session");
    const read = locker.decryptText(list.value.encryptedCurrentSession as EncryptedValue, {
      table: "department",
      rowId: "1",
      field: "current-session",
    });
    expect(read).toEqual({ ok: true, value: "2025/2026" });
  });

  it("adds classes, once each", async () => {
    const first = newClass("2022/2023");
    classOf2022 = first.cohortId;
    expect(await api.call("addClass", first, hodToken)).toEqual({ ok: true, value: { cohortId: first.cohortId } });
    expect((await api.call("addClass", newClass("2021/2022"), hodToken)).ok).toBe(true);
    // the same entry session again, with a new id: the lookup hash catches it
    expect(await api.call("addClass", newClass("2022/2023"), hodToken)).toEqual({ ok: false, reason: "class-exists" });
    // a made up id is refused before it reaches the database
    expect(await api.call("addClass", { ...newClass("2023/2024"), cohortId: "not-a-uuid" }, hodToken)).toEqual({
      ok: false,
      reason: "invalid-request",
    });
  });

  it("gives a class to one advisor at a time, and shows advisors only their own", async () => {
    // before they have a class, an advisor sees none
    const none = await api.call("listClasses", {}, advisorToken);
    expect(none.ok && none.value.cohorts).toEqual([]);

    expect(await api.call("assignAdvisor", { cohortId: classOf2022, advisorId }, hodToken)).toEqual({
      ok: true,
      value: { assigned: true },
    });
    const own = await api.call("listClasses", {}, advisorToken);
    expect(own.ok && own.value.cohorts.map((cohort) => cohort.id)).toEqual([classOf2022]);
    expect(own.ok && own.value.cohorts[0]?.advisorName).toBe("Ada Obi");

    // giving the same class to the second advisor takes it from the first
    expect((await api.call("assignAdvisor", { cohortId: classOf2022, advisorId: secondAdvisorId }, hodToken)).ok).toBe(true);
    const afterMove = await api.call("listAdvisors", {}, hodToken);
    const cohortsByAdvisor = afterMove.ok
      ? Object.fromEntries(afterMove.value.advisors.map((advisor) => [advisor.id, advisor.cohortId]))
      : {};
    expect(cohortsByAdvisor).toEqual({ [advisorId]: null, [secondAdvisorId]: classOf2022 });

    // and back again, then leaving it without an advisor
    expect((await api.call("assignAdvisor", { cohortId: classOf2022, advisorId }, hodToken)).ok).toBe(true);
    expect((await api.call("assignAdvisor", { cohortId: classOf2022, advisorId: null }, hodToken)).ok).toBe(true);
    const empty = await api.call("listClasses", {}, advisorToken);
    expect(empty.ok && empty.value.cohorts).toEqual([]);

    expect(await api.call("assignAdvisor", { cohortId: randomUUID(), advisorId }, hodToken)).toEqual({
      ok: false,
      reason: "class-not-found",
    });
  });

  it("deactivating an advisor logs them out at once; reactivating lets them back in", async () => {
    expect((await api.call("assignAdvisor", { cohortId: classOf2022, advisorId }, hodToken)).ok).toBe(true);
    expect(await api.call("setAdvisorActive", { advisorId, isActive: false }, hodToken)).toEqual({
      ok: true,
      value: { isActive: false },
    });

    // their session has ended, and no code is sent to them
    expect(await api.call("listClasses", {}, advisorToken)).toEqual({ ok: false, reason: "not-logged-in" });
    expect(await api.call("requestLoginCode", { email: advisorEmail })).toEqual({ ok: false, reason: "failed" });
    // a deactivated advisor can't be given a class
    expect(await api.call("assignAdvisor", { cohortId: classOf2022, advisorId }, hodToken)).toEqual({
      ok: false,
      reason: "advisor-deactivated",
    });

    expect((await api.call("setAdvisorActive", { advisorId, isActive: true }, hodToken)).ok).toBe(true);
    // they still have their class, and their computer is still approved
    const login = await api.logIn(advisorEmail, advisorDevice.publicKey);
    expect(login.device.status).toBe("approved");
    const list = await api.call("listAdvisors", {}, hodToken);
    expect(list.ok && list.value.advisors.find((advisor) => advisor.id === advisorId)?.cohortId).toBe(classOf2022);
  });

  it("advances the session once, adding the new 100 level class", async () => {
    const next = newClass("2026/2027");
    const wrongVersion = await api.call(
      "advanceSession",
      { encryptedCurrentSession: encryptedSession("2026/2027"), expectedSessionVersion: currentVersion - 1, newCohort: next },
      hodToken,
    );
    expect(wrongVersion).toEqual({ ok: false, reason: "changed-elsewhere" });

    const advanced = await api.call(
      "advanceSession",
      { encryptedCurrentSession: encryptedSession("2026/2027"), expectedSessionVersion: currentVersion, newCohort: next },
      hodToken,
    );
    expect(advanced).toEqual({ ok: true, value: { sessionVersion: currentVersion + 1 } });

    // a second click with the same version does nothing
    const doubleClick = await api.call(
      "advanceSession",
      { encryptedCurrentSession: encryptedSession("2027/2028"), expectedSessionVersion: currentVersion, newCohort: newClass("2027/2028") },
      hodToken,
    );
    expect(doubleClick).toEqual({ ok: false, reason: "changed-elsewhere" });
    currentVersion += 1;

    const list = await api.call("listClasses", {}, hodToken);
    expect(list.ok && list.value.cohorts.map((cohort) => cohort.id)).toContain(next.cohortId);
    expect(list.ok && list.value.cohorts).toHaveLength(3);
  });

  it("still advances when the new class was already added by hand", async () => {
    const early = newClass("2027/2028");
    expect((await api.call("addClass", early, hodToken)).ok).toBe(true);
    const advanced = await api.call(
      "advanceSession",
      { encryptedCurrentSession: encryptedSession("2027/2028"), expectedSessionVersion: currentVersion, newCohort: newClass("2027/2028") },
      hodToken,
    );
    expect(advanced.ok).toBe(true);
    const list = await api.call("listClasses", {}, hodToken);
    expect(list.ok && list.value.cohorts).toHaveLength(4);
  });

  it("removes a class and frees its advisor", async () => {
    expect(await api.call("removeClass", { cohortId: classOf2022 }, hodToken)).toEqual({ ok: true, value: { removed: true } });
    expect(await api.call("removeClass", { cohortId: classOf2022 }, hodToken)).toEqual({ ok: false, reason: "class-not-found" });
    const list = await api.call("listAdvisors", {}, hodToken);
    expect(list.ok && list.value.advisors.find((advisor) => advisor.id === advisorId)?.cohortId).toBeNull();
  });

  it("stores no session or name in readable form", async () => {
    const rows = await api.tools.database.execute(
      // only the stored values: ids and dates contain digits by nature
      sql`select c.entry_session_lookup, c.encrypted_entry_session, d.encrypted_current_session,
                 a.encrypted_name, a.encrypted_email
          from cohorts c, department d, accounts a`,
    );
    const everything = JSON.stringify(rows.rows);
    for (const plain of ["2021", "2022", "2025", "2026", "Ada", "Ben", "example.com"]) {
      expect(everything).not.toContain(plain);
    }
  });
});
