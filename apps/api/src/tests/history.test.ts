import { randomUUID } from "node:crypto";
import { makeLookupHash, type EncryptedValue } from "@sentportal/crypto";
import { courseDetailsSchema, semesterKey, type CourseDetails, type SemesterResult, type SessionName } from "@sentportal/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, type TestApi } from "./test-api";
import { setUpTestDepartment, type TestDepartment } from "./test-department";

// browsing and history against a real database: a class's results for every
// semester, edits by hand, the audit log, course titles and the hod's
// activity log.

let api: TestApi;
let department: TestDepartment;
let adaToken = "";
let adaId = "";
let classA = "";
let classB = "";
let okafor = "";

const result = (semester: "first" | "second", gpa: string): SemesterResult => ({
  session: "2024/2025",
  semester,
  level: 300,
  previousGpa: null,
  gpa,
  cgpa: gpa,
  courses: [{ code: "SEN 301", grade: "A" }],
});
const lookupFor = (semester: "first" | "second") =>
  makeLookupHash(department.departmentKey, "semester", semesterKey("2024/2025" as SessionName, semester));

function audit(studentId: string, action: "student-added" | "results-added" | "results-changed") {
  const auditId = randomUUID();
  return {
    auditId,
    studentId,
    action,
    encryptedDetails: department.locker.encryptJson({ reason: action }, { table: "audit_log", rowId: auditId, field: "details" }),
  };
}

// saves one semester's record for a student; layout null like a hand edit
async function saveRecord(semester: "first" | "second", encryptedLayout: string | null) {
  const recordId = randomUUID();
  const saved = await api.call(
    "saveSemesterResults",
    {
      cohortId: classA,
      semesterLookup: lookupFor(semester),
      added: [{ recordId, studentId: okafor, encryptedResult: department.locker.encryptJson(result(semester, "4.00"), { table: "semester_results", rowId: recordId, field: "result" }) }],
      changed: [],
      courses: [],
      encryptedLayout,
      audit: [audit(okafor, "results-added")],
    },
    adaToken,
  );
  if (!saved.ok) throw new Error(saved.reason);
}

beforeAll(async () => {
  api = await createTestApi();
  department = await setUpTestDepartment(api);
  const ada = await department.addApprovedAdvisor("ada@example.com", "Ada Obi");
  adaToken = ada.token;
  adaId = ada.advisorId;
  const a = department.newClass("2022/2023");
  const b = department.newClass("2023/2024");
  classA = a.cohortId;
  classB = b.cohortId;
  for (const cohort of [a, b]) {
    const added = await api.call("addClass", cohort, department.hodToken);
    if (!added.ok) throw new Error(added.reason);
  }
  await api.call("assignAdvisor", { cohortId: classA, advisorId: ada.advisorId }, department.hodToken);

  okafor = randomUUID();
  const student = await api.call(
    "saveClassListChanges",
    {
      cohortId: classA,
      added: [
        {
          studentId: okafor,
          regNumberLookup: makeLookupHash(department.departmentKey, "reg-number", "20221000001"),
          encryptedDetails: department.locker.encryptJson({ regNumber: "20221000001", name: "OKAFOR", email: null }, { table: "students", rowId: okafor, field: "details" }),
        },
      ],
      changed: [],
      removed: [],
      audit: [audit(okafor, "student-added")],
    },
    adaToken,
  );
  if (!student.ok) throw new Error(student.reason);
});

afterAll(async () => {
  await api.close();
});

describe("a class's results and history", () => {
  it("lists every semester's results of a class, only for those who may see it", async () => {
    const layout = department.locker.encryptJson({ titles: {}, courseCodes: {}, decimalPlaces: 2 }, { table: "sheet_layouts", rowId: classA, field: "layout" });
    await saveRecord("first", layout);
    // an edit by hand sends no layout and leaves the remembered one alone
    await saveRecord("second", null);
    const stored = await api.tools.database.execute(sql`select encrypted_layout from sheet_layouts`);
    expect(stored.rows).toEqual([{ encrypted_layout: layout }]);

    const all = await api.call("listClassResults", { cohortId: classA }, adaToken);
    expect(all.ok && all.value.records).toHaveLength(2);
    expect(await api.call("listClassResults", { cohortId: classB }, adaToken)).toEqual({ ok: false, reason: "not-your-class" });
  });

  it("lists a class's changes newest first, with who made each, for the whole class or one student", async () => {
    const all = await api.call("listAuditEntries", { scope: { kind: "class", cohortId: classA, studentId: null } }, adaToken);
    if (!all.ok) throw new Error(all.reason);
    expect(all.value.entries.map((entry) => entry.action)).toEqual(["results-added", "results-added", "student-added"]);
    expect(all.value.entries.every((entry) => entry.byName === "Ada Obi" && entry.studentId === okafor)).toBe(true);
    const times = all.value.entries.map((entry) => entry.happenedAt);
    expect([...times].sort().reverse()).toEqual(times);

    const none = await api.call("listAuditEntries", { scope: { kind: "class", cohortId: classA, studentId: randomUUID() } }, adaToken);
    expect(none.ok && none.value.entries).toEqual([]);
    expect(await api.call("listAuditEntries", { scope: { kind: "class", cohortId: classB, studentId: null } }, adaToken)).toEqual({
      ok: false,
      reason: "not-your-class",
    });
  });
});

describe("course titles", () => {
  it("saves a course's titles with an audit entry, and refuses a change made from an old copy", async () => {
    const courseId = randomUUID();
    const details: CourseDetails = { code: "SEN 301", firstSeenSession: "2024/2025", firstSeenLevel: 300, titles: [] };
    const location = { table: "courses", rowId: courseId, field: "details" };
    await api.tools.database.execute(
      sql`insert into courses (id, code_lookup, encrypted_details) values (${courseId}, ${"lookup-sen-301"}, ${department.locker.encryptJson(details, location)})`,
    );

    const list = await api.call("listCourses", {}, adaToken);
    if (!list.ok) throw new Error(list.reason);
    const stored = list.value.courses.find((course) => course.courseId === courseId);
    if (!stored) throw new Error("missing");
    expect(department.locker.decryptJson(courseDetailsSchema, stored.encryptedDetails as EncryptedValue, location)).toEqual({ ok: true, value: details });

    const titled: CourseDetails = { ...details, titles: [{ title: "Software Testing", fromSession: "2024/2025" }] };
    const save = (expectedUpdatedAt: string, id = courseId) => {
      const auditId = randomUUID();
      return api.call(
        "saveCourse",
        {
          courseId: id,
          encryptedDetails: department.locker.encryptJson(titled, location),
          expectedUpdatedAt,
          audit: { auditId, encryptedDetails: department.locker.encryptJson({ reason: "x" }, { table: "audit_log", rowId: auditId, field: "details" }) },
        },
        adaToken,
      );
    };
    expect(await save("2020-01-01T00:00:00.000Z")).toEqual({ ok: false, reason: "changed-elsewhere" });
    expect(await save(stored.updatedAt, randomUUID())).toEqual({ ok: false, reason: "course-not-found" });
    expect(await save(stored.updatedAt)).toEqual({ ok: true, value: { saved: true } });
    expect(await save(stored.updatedAt)).toEqual({ ok: false, reason: "changed-elsewhere" });

    const history = await api.call("listAuditEntries", { scope: { kind: "courses" } }, adaToken);
    expect(history.ok && history.value.entries.map((entry) => [entry.action, entry.courseId, entry.studentId])).toEqual([["course-changed", courseId, null]]);
  });
});

describe("the activity log", () => {
  it("is only for the hod, and shows each action with its person, computer and details", async () => {
    expect((await api.call("listActivity", { accountId: null, since: null, until: null }, adaToken)).ok).toBe(false);

    const adas = await api.call("listActivity", { accountId: adaId, since: null, until: null }, department.hodToken);
    if (!adas.ok) throw new Error(adas.reason);
    expect(adas.value.entries.length).toBeGreaterThan(0);
    expect(adas.value.entries.every((entry) => entry.accountName === "Ada Obi")).toBe(true);
    const saved = adas.value.entries.find((entry) => entry.action === "results-saved");
    expect(saved?.details).toMatchObject({ cohortId: classA, added: "1", changed: "0" });
    expect(saved?.deviceName).toEqual(expect.any(String));
    expect(adas.value.people.map((person) => person.name).sort()).toEqual(["Ada Obi", "Test HOD"]);

    const future = await api.call("listActivity", { accountId: null, since: "2999-01-01T00:00:00.000Z", until: null }, department.hodToken);
    expect(future.ok && future.value.entries).toEqual([]);
  });
});
