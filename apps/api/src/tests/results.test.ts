import { randomUUID } from "node:crypto";
import { makeLookupHash, type EncryptedValue } from "@sentportal/crypto";
import { semesterKey, semesterResultSchema, type SemesterResult, type SessionName, type StudentDetails } from "@sentportal/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, type TestApi } from "./test-api";
import { setUpTestDepartment, type TestDepartment } from "./test-department";

// saving result sheets against a real database: advisors work only on their
// own class, each record has an audit entry, a student has one record per
// semester, saves are all or nothing, and the ai only gets title rows.

let api: TestApi;
let department: TestDepartment;
let adaToken = "";
let classA = "";
let classB = "";
let okafor = "";
let bello = "";
let benStudent = "";
let firstSemester = "";

const sample: SemesterResult = {
  session: "2024/2025",
  semester: "first",
  level: 300,
  previousGpa: "3.67",
  gpa: "4.25",
  cgpa: "3.88",
  courses: [
    { code: "SEN 301", grade: "A" },
    { code: "SEN 303", grade: "B" },
  ],
};

const resultLocation = (recordId: string) => ({ table: "semester_results", rowId: recordId, field: "result" });

function encryptedAudit(studentId: string, action: "results-added" | "results-changed") {
  const auditId = randomUUID();
  return {
    auditId,
    studentId,
    action,
    encryptedDetails: department.locker.encryptJson(
      { source: "upload", reason: "Result sheet from the exams officer", before: null, after: sample },
      { table: "audit_log", rowId: auditId, field: "details" },
    ),
  };
}

function newRecord(studentId: string, result: SemesterResult = sample) {
  const recordId = randomUUID();
  return { recordId, studentId, encryptedResult: department.locker.encryptJson(result, resultLocation(recordId)) };
}

function course(code: string) {
  const courseId = randomUUID();
  return {
    courseId,
    codeLookup: makeLookupHash(department.departmentKey, "course-code", code),
    encryptedDetails: department.locker.encryptJson(
      { code, firstSeenSession: "2024/2025", firstSeenLevel: 300 },
      { table: "courses", rowId: courseId, field: "details" },
    ),
  };
}

function layout() {
  return department.locker.encryptJson({ titles: { regNumber: "REG NO" }, decimalPlaces: 2 }, { table: "sheet_layouts", rowId: classA, field: "layout" });
}

// saves new records for these students, with matching audit entries
function saveAdded(cohortId: string, studentIds: string[], token: string) {
  const added = studentIds.map((studentId) => newRecord(studentId));
  return api.call(
    "saveSemesterResults",
    {
      cohortId,
      semesterLookup: firstSemester,
      added,
      changed: [],
      courses: [course("SEN 301"), course("SEN 303")],
      encryptedLayout: layout(),
      audit: studentIds.map((studentId) => encryptedAudit(studentId, "results-added")),
    },
    token,
  );
}

// adds students to a class and returns their ids
async function addStudents(cohortId: string, token: string, regNumbers: string[]): Promise<string[]> {
  const students = regNumbers.map((regNumber) => {
    const studentId = randomUUID();
    const details: StudentDetails = { regNumber, name: `Student ${regNumber}`, email: null };
    return {
      studentId,
      regNumberLookup: makeLookupHash(department.departmentKey, "reg-number", regNumber),
      encryptedDetails: department.locker.encryptJson(details, { table: "students", rowId: studentId, field: "details" }),
    };
  });
  const audit = students.map((student) => {
    const auditId = randomUUID();
    return {
      auditId,
      studentId: student.studentId,
      action: "student-added" as const,
      encryptedDetails: department.locker.encryptJson({ reason: "x" }, { table: "audit_log", rowId: auditId, field: "details" }),
    };
  });
  const saved = await api.call("saveClassListChanges", { cohortId, added: students, changed: [], removed: [], audit }, token);
  if (!saved.ok) throw new Error(saved.reason);
  return students.map((student) => student.studentId);
}

beforeAll(async () => {
  api = await createTestApi();
  department = await setUpTestDepartment(api);
  const ada = await department.addApprovedAdvisor("ada@example.com", "Ada Obi");
  const ben = await department.addApprovedAdvisor("ben@example.com", "Ben Eze");
  adaToken = ada.token;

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

  [okafor = "", bello = ""] = await addStudents(classA, adaToken, ["20221000001", "20221000003"]);
  [benStudent = ""] = await addStudents(classB, ben.token, ["20231000001"]);
  firstSemester = makeLookupHash(department.departmentKey, "semester", semesterKey("2024/2025" as SessionName, "first"));
});

afterAll(async () => {
  await api.close();
});

describe("saving results", () => {
  it("saves a class's results encrypted, with the layout, course codes and an audit entry each", async () => {
    const saved = await saveAdded(classA, [okafor], adaToken);
    expect(saved).toEqual({ ok: true, value: { added: 1, changed: 0 } });

    const list = await api.call("listSemesterResults", { cohortId: classA, semesterLookup: firstSemester }, adaToken);
    if (!list.ok) throw new Error(list.reason);
    expect(list.value.records).toHaveLength(1);
    expect(list.value.encryptedLayout).not.toBeNull();
    const record = list.value.records[0];
    if (!record) throw new Error("missing");
    const result = department.locker.decryptJson(semesterResultSchema, record.encryptedResult as EncryptedValue, resultLocation(record.recordId));
    expect(result).toEqual({ ok: true, value: sample });

    // another semester has nothing yet
    const otherSemester = makeLookupHash(department.departmentKey, "semester", semesterKey("2024/2025" as SessionName, "second"));
    const other = await api.call("listSemesterResults", { cohortId: classA, semesterLookup: otherSemester }, adaToken);
    expect(other.ok && other.value.records).toEqual([]);

    const counts = await api.tools.database.execute(sql`
      select (select count(*) from courses) as courses,
             (select count(*) from audit_log where action = 'results-added') as audit,
             (select count(*) from activity_log where action = 'results-saved') as activity`);
    expect(counts.rows[0]).toEqual({ courses: "2", audit: "1", activity: "1" });

    // nothing readable reaches the database
    const stored = await api.tools.database.execute(sql`select encrypted_result from semester_results`);
    expect(JSON.stringify(stored.rows)).not.toContain("SEN 301");
  });

  it("keeps a student to one record per semester, and saves nothing when one fails", async () => {
    const again = await saveAdded(classA, [bello, okafor], adaToken);
    expect(again).toEqual({ ok: false, reason: "results-already-saved" });
    const list = await api.call("listSemesterResults", { cohortId: classA, semesterLookup: firstSemester }, adaToken);
    expect(list.ok && list.value.records.map((record) => record.studentId)).toEqual([okafor]);
  });

  it("lets an advisor work only on their own class's students", async () => {
    expect(await saveAdded(classB, [benStudent], adaToken)).toEqual({ ok: false, reason: "not-your-class" });
    expect(await api.call("listSemesterResults", { cohortId: classB, semesterLookup: firstSemester }, adaToken)).toEqual({
      ok: false,
      reason: "not-your-class",
    });
    // even the hod can't save a student under the wrong class
    expect(await saveAdded(classA, [benStudent], department.hodToken)).toEqual({ ok: false, reason: "student-not-found" });
  });

  it("changes a record only if nobody changed it in the meantime", async () => {
    const list = await api.call("listSemesterResults", { cohortId: classA, semesterLookup: firstSemester }, adaToken);
    if (!list.ok) throw new Error(list.reason);
    const record = list.value.records[0];
    if (!record) throw new Error("missing");
    const changedResult: SemesterResult = { ...sample, gpa: "4.50" };
    const change = (expectedUpdatedAt: string) =>
      api.call(
        "saveSemesterResults",
        {
          cohortId: classA,
          semesterLookup: firstSemester,
          added: [],
          changed: [
            {
              recordId: record.recordId,
              studentId: okafor,
              encryptedResult: department.locker.encryptJson(changedResult, resultLocation(record.recordId)),
              expectedUpdatedAt,
            },
          ],
          courses: [],
          encryptedLayout: layout(),
          audit: [encryptedAudit(okafor, "results-changed")],
        },
        adaToken,
      );

    expect(await change("2020-01-01T00:00:00.000Z")).toEqual({ ok: false, reason: "changed-elsewhere" });
    expect(await change(record.updatedAt)).toEqual({ ok: true, value: { added: 0, changed: 1 } });
    expect(await change(record.updatedAt)).toEqual({ ok: false, reason: "changed-elsewhere" });
  });

  it("refuses a save whose audit entries don't match its changes, or that changes nothing", async () => {
    const record = newRecord(bello);
    const base = { cohortId: classA, semesterLookup: firstSemester, changed: [], courses: [], encryptedLayout: layout() };
    expect(await api.call("saveSemesterResults", { ...base, added: [record], audit: [] }, adaToken)).toEqual({
      ok: false,
      reason: "audit-does-not-match",
    });
    expect(
      await api.call("saveSemesterResults", { ...base, added: [record], audit: [encryptedAudit(okafor, "results-added")] }, adaToken),
    ).toEqual({ ok: false, reason: "audit-does-not-match" });
    expect(await api.call("saveSemesterResults", { ...base, added: [], audit: [] }, adaToken)).toEqual({ ok: false, reason: "nothing-to-save" });
  });

  it("keeps each course code once, however many sheets have it", async () => {
    expect(await saveAdded(classA, [bello], adaToken)).toEqual({ ok: true, value: { added: 1, changed: 0 } });
    const courses = await api.tools.database.execute(sql`select count(*) as count from courses`);
    expect(courses.rows[0]).toEqual({ count: "2" });
  });

  it("won't remove a student who has results", async () => {
    const students = await api.call("listStudents", { cohortId: classA }, adaToken);
    if (!students.ok) throw new Error(students.reason);
    const student = students.value.students.find((each) => each.id === okafor);
    if (!student) throw new Error("missing");
    const auditId = randomUUID();
    const removed = await api.call(
      "saveClassListChanges",
      {
        cohortId: classA,
        added: [],
        changed: [],
        removed: [{ studentId: okafor, expectedUpdatedAt: student.updatedAt }],
        audit: [
          {
            auditId,
            studentId: okafor,
            action: "student-removed",
            encryptedDetails: department.locker.encryptJson({ reason: "x" }, { table: "audit_log", rowId: auditId, field: "details" }),
          },
        ],
      },
      adaToken,
    );
    expect(removed).toEqual({ ok: false, reason: "student-has-results" });
  });
});

describe("asking the ai for a layout", () => {
  const titleRows = "Row 4: A=S/N | B=NAME | C=REG NO | D=SEN 301 | E=GPA | F=CGPA";

  it("says so when the ai isn't set up", async () => {
    expect(await api.call("findSheetLayoutWithAi", { titleRows }, adaToken)).toEqual({ ok: false, reason: "ai-not-set-up" });
  });

  it("passes on only the title rows, and returns the ai's guess", async () => {
    const columns = [
      { column: "C", role: "reg-number" as const, courseCode: null },
      { column: "D", role: "course" as const, courseCode: "SEN 301" },
    ];
    api.setAiAnswer({ ok: true, value: columns });
    expect(await api.call("findSheetLayoutWithAi", { titleRows }, adaToken)).toEqual({ ok: true, value: { columns } });
    expect(api.askedAi.at(-1)).toBe(titleRows);
  });

  it("is only for approved computers", async () => {
    expect((await api.call("findSheetLayoutWithAi", { titleRows }, "not-a-token")).ok).toBe(false);
  });
});
