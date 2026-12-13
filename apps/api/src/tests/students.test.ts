import { randomUUID } from "node:crypto";
import { makeLookupHash, type EncryptedValue } from "@sentportal/crypto";
import { studentDetailsSchema, type AuditAction, type StudentDetails } from "@sentportal/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, type TestApi } from "./test-api";
import { setUpTestDepartment, type TestDepartment } from "./test-department";

// saving class lists against a real database: advisors work only on their
// own class, every change has an audit entry, a reg number belongs to one
// student only, and a save either happens completely or not at all.

let api: TestApi;
let department: TestDepartment;
let adaToken = "";
let benToken = "";
let classA = "";
let classB = "";

// one student, encrypted the way the app encrypts them
function newStudent(regNumber: string, name: string, email: string | null = null) {
  const studentId = randomUUID();
  const details: StudentDetails = { regNumber, name, email };
  return {
    studentId,
    regNumberLookup: makeLookupHash(department.departmentKey, "reg-number", regNumber),
    encryptedDetails: department.locker.encryptJson(details, { table: "students", rowId: studentId, field: "details" }),
  };
}

// the audit entry the app sends with each change
function auditFor(studentId: string, action: AuditAction) {
  const auditId = randomUUID();
  return {
    auditId,
    studentId,
    action,
    encryptedDetails: department.locker.encryptJson(
      { source: "upload", reason: "Class list from the faculty", before: null, after: null },
      { table: "audit_log", rowId: auditId, field: "details" },
    ),
  };
}

// adds students to a class with matching audit entries
function saveAdded(cohortId: string, students: ReturnType<typeof newStudent>[], token: string) {
  return api.call(
    "saveClassListChanges",
    { cohortId, added: students, changed: [], removed: [], audit: students.map((student) => auditFor(student.studentId, "student-added")) },
    token,
  );
}

// a class's students, decrypted
async function studentsIn(cohortId: string, token: string) {
  const list = await api.call("listStudents", { cohortId }, token);
  if (!list.ok) throw new Error(list.reason);
  return list.value.students.map((student) => {
    const details = department.locker.decryptJson(studentDetailsSchema, student.encryptedDetails as EncryptedValue, {
      table: "students",
      rowId: student.id,
      field: "details",
    });
    if (!details.ok) throw new Error(details.reason);
    return { ...student, ...details.value };
  });
}

beforeAll(async () => {
  api = await createTestApi();
  department = await setUpTestDepartment(api);
  const ada = await department.addApprovedAdvisor("ada@example.com", "Ada Obi");
  const ben = await department.addApprovedAdvisor("ben@example.com", "Ben Eze");
  adaToken = ada.token;
  benToken = ben.token;

  const a = department.newClass("2022/2023");
  const b = department.newClass("2023/2024");
  classA = a.cohortId;
  classB = b.cohortId;
  for (const cohort of [a, b]) {
    const added = await api.call("addClass", cohort, department.hodToken);
    if (!added.ok) throw new Error(added.reason);
  }
  await api.call("assignAdvisor", { cohortId: classA, advisorId: ada.advisorId }, department.hodToken);
  await api.call("assignAdvisor", { cohortId: classB, advisorId: ben.advisorId }, department.hodToken);
});

afterAll(async () => {
  await api.close();
});

describe("class lists", () => {
  it("saves a first class list", async () => {
    const saved = await saveAdded(
      classA,
      [newStudent("20221000001", "OKAFOR CHINEDU", "chinedu@example.com"), newStudent("20221000002", "ADEYEMI TOLU"), newStudent("20221000003", "BELLO AMINA")],
      adaToken,
    );
    expect(saved).toEqual({ ok: true, value: { added: 3, changed: 0, removed: 0 } });
    expect((await studentsIn(classA, adaToken)).map((student) => student.regNumber).sort()).toEqual([
      "20221000001",
      "20221000002",
      "20221000003",
    ]);
  });

  it("keeps advisors to their own class; the hod can see any", async () => {
    expect(await api.call("listStudents", { cohortId: classA }, benToken)).toEqual({ ok: false, reason: "not-your-class" });
    expect(await saveAdded(classA, [newStudent("20221000009", "X Y")], benToken)).toEqual({ ok: false, reason: "not-your-class" });
    expect(await api.call("listStudents", { cohortId: randomUUID() }, adaToken)).toEqual({ ok: false, reason: "class-not-found" });
    expect(await studentsIn(classA, department.hodToken)).toHaveLength(3);
  });

  it("refuses a save whose audit entries don't match its changes", async () => {
    const student = newStudent("20221000004", "EZE IFEOMA");
    const withoutAudit = await api.call(
      "saveClassListChanges",
      { cohortId: classA, added: [student], changed: [], removed: [], audit: [] },
      adaToken,
    );
    expect(withoutAudit).toEqual({ ok: false, reason: "audit-does-not-match" });

    const wrongKind = await api.call(
      "saveClassListChanges",
      { cohortId: classA, added: [student], changed: [], removed: [], audit: [auditFor(student.studentId, "student-removed")] },
      adaToken,
    );
    expect(wrongKind).toEqual({ ok: false, reason: "audit-does-not-match" });

    const empty = await api.call("saveClassListChanges", { cohortId: classA, added: [], changed: [], removed: [], audit: [] }, adaToken);
    expect(empty).toEqual({ ok: false, reason: "nothing-to-save" });
  });

  it("never lets one reg number belong to two students", async () => {
    // already in ada's class
    expect(await saveAdded(classB, [newStudent("20221000001", "OKAFOR CHINEDU")], benToken)).toEqual({
      ok: false,
      reason: "reg-number-taken",
    });

    const lookup = makeLookupHash(department.departmentKey, "reg-number", "20221000001");
    const fresh = makeLookupHash(department.departmentKey, "reg-number", "20231000001");
    expect(await api.call("findRegNumbersElsewhere", { cohortId: classB, regNumberLookups: [lookup, fresh] }, benToken)).toEqual({
      ok: true,
      value: { elsewhere: [lookup] },
    });
    // a student in your own class isn't "elsewhere"
    expect(await api.call("findRegNumbersElsewhere", { cohortId: classA, regNumberLookups: [lookup] }, adaToken)).toEqual({
      ok: true,
      value: { elsewhere: [] },
    });
  });

  it("changes a student, unless someone else changed them first, and then saves nothing at all", async () => {
    const [student] = (await studentsIn(classA, adaToken)).filter((row) => row.regNumber === "20221000002");
    if (!student) throw new Error("missing student");
    const changedDetails = department.locker.encryptJson(
      { regNumber: "20221000002", name: "ADEYEMI TOLULOPE", email: null },
      { table: "students", rowId: student.id, field: "details" },
    );
    const change = { studentId: student.id, encryptedDetails: changedDetails, expectedUpdatedAt: student.updatedAt };
    const alsoAdded = newStudent("20221000005", "NWOSU EMEKA");

    const stale = await api.call(
      "saveClassListChanges",
      {
        cohortId: classA,
        added: [alsoAdded],
        changed: [{ ...change, expectedUpdatedAt: "2020-01-01T00:00:00.000Z" }],
        removed: [],
        audit: [auditFor(alsoAdded.studentId, "student-added"), auditFor(student.id, "student-changed")],
      },
      adaToken,
    );
    expect(stale).toEqual({ ok: false, reason: "changed-elsewhere" });
    // the added student in the same save was undone too
    expect((await studentsIn(classA, adaToken)).map((row) => row.regNumber)).not.toContain("20221000005");

    const saved = await api.call(
      "saveClassListChanges",
      { cohortId: classA, added: [], changed: [change], removed: [], audit: [auditFor(student.id, "student-changed")] },
      adaToken,
    );
    expect(saved).toEqual({ ok: true, value: { added: 0, changed: 1, removed: 0 } });
    const after = (await studentsIn(classA, adaToken)).find((row) => row.id === student.id);
    expect(after?.name).toBe("ADEYEMI TOLULOPE");
    expect(after?.updatedAt).not.toBe(student.updatedAt);
  });

  it("removes a student but keeps their history", async () => {
    const [student] = (await studentsIn(classA, adaToken)).filter((row) => row.regNumber === "20221000003");
    if (!student) throw new Error("missing student");
    const removed = await api.call(
      "saveClassListChanges",
      {
        cohortId: classA,
        added: [],
        changed: [],
        removed: [{ studentId: student.id, expectedUpdatedAt: student.updatedAt }],
        audit: [auditFor(student.id, "student-removed")],
      },
      adaToken,
    );
    expect(removed).toEqual({ ok: true, value: { added: 0, changed: 0, removed: 1 } });
    expect(await studentsIn(classA, adaToken)).toHaveLength(2);

    const history = await api.tools.database.execute(sql`select action from audit_log where student_id = ${student.id} order by happened_at`);
    expect(history.rows.map((row) => row.action)).toEqual(["student-added", "student-removed"]);
  });

  it("won't remove a class that has students", async () => {
    expect(await api.call("removeClass", { cohortId: classA }, department.hodToken)).toEqual({ ok: false, reason: "class-has-students" });
  });

  it("stores no reg number, name or reason in readable form", async () => {
    const rows = await api.tools.database.execute(
      sql`select s.reg_number_lookup, s.encrypted_details, a.encrypted_details as audit_details from students s, audit_log a`,
    );
    const everything = JSON.stringify(rows.rows);
    for (const plain of ["2022100000", "OKAFOR", "ADEYEMI", "chinedu", "Class list from"]) {
      expect(everything).not.toContain(plain);
    }
  });
});
