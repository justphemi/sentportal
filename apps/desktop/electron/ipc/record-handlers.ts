import { randomUUID } from "node:crypto";
import {
  cleanEmailAddress,
  fail,
  readCourseCode,
  readGrade,
  readSessionName,
  semesterSchema,
  sessionsStudied,
  succeed,
  type CourseResult,
  type Result,
  type SemesterResult,
  type SessionName,
  type StudentDetails,
} from "@sentportal/shared";
import { BrowserWindow, dialog } from "electron";
import writeXlsxFile from "write-excel-file/node";
import type { AllRecords, StudentPage, StudentRecord } from "../bridge/bridge-types";
import { encryptAuditEntry, encryptStudentDetails } from "../class-list/student-encryption";
import { loadHistory } from "../history/load-history";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { loadClassRecords } from "../records/load-class-records";
import { loadCourses } from "../records/load-courses";
import { readTypedGpa } from "../records/read-typed-gpa";
import { differencesBetween } from "../result-sheet/compare-results";
import { encryptCourse, encryptResult, semesterLookup } from "../result-sheet/result-encryption";
import { handleBridgeCall, isText } from "./handle-bridge-call";
import { loadOneClass } from "../records/load-one-class";
import { findSemestersWithout } from "../records/semesters-without";
import { loadOverview } from "./load-classes-overview";

// a reason is one or two sentences; this is generous
const longestReason = 500;
// an exported table is at most this big
const mostExportRows = 100_000;

const checkReason = (reason: unknown): reason is string => isText(reason, longestReason) && reason.trim() !== "";

// a semester typed on a student's page, checked and turned into results
function readSemesterEdit(value: unknown): Result<Omit<SemesterResult, "level" | "session"> & { session: SessionName }, string> {
  if (typeof value !== "object" || value === null) return fail("invalid-request");
  const edit = value as Record<string, unknown>;
  const session = typeof edit.session === "string" ? readSessionName(edit.session) : null;
  const semester = semesterSchema.safeParse(edit.semester);
  if (!session || !semester.success) return fail("invalid-request");

  const gpas = [edit.previousGpa, edit.gpa, edit.cgpa].map((typed) => (typeof typed === "string" ? readTypedGpa(typed) : null));
  const [previousGpa, gpa, cgpa] = gpas;
  if (!previousGpa || !gpa || !cgpa) return fail("bad-typed-gpa");

  if (!Array.isArray(edit.courses) || edit.courses.length > 100) return fail("invalid-request");
  const courses: CourseResult[] = [];
  for (const course of edit.courses as unknown[]) {
    const { code, grade } = (typeof course === "object" && course !== null ? course : {}) as Record<string, unknown>;
    const courseCode = typeof code === "string" ? readCourseCode(code) : null;
    const courseGrade = typeof grade === "string" ? readGrade(grade) : null;
    if (!courseCode) return fail("bad-typed-course-code");
    if (!courseGrade) return fail("bad-typed-grade");
    if (courses.some((each) => each.code === courseCode)) return fail("course-twice");
    courses.push({ code: courseCode, grade: courseGrade });
  }
  if (courses.length === 0) return fail("no-courses");
  return succeed({ session, semester: semester.data, previousGpa: previousGpa.value, gpa: gpa.value, cgpa: cgpa.value, courses });
}

// browsing students, a student's page, and edits by hand
export function registerRecordHandlers(): void {
  handleBridgeCall("records.all", async () => {
    const [overview, courses] = await Promise.all([loadOverview(), loadCourses()]);
    if (!overview.ok) return overview;
    if (!courses.ok) return courses;
    const classes = overview.value.classes.filter((row) => row.entrySession !== null);
    const loaded = await Promise.all(classes.map((row) => loadClassRecords(row, courses.value)));
    const students: StudentRecord[] = [];
    for (const one of loaded) {
      if (!one.ok) return one;
      students.push(...one.value.records);
    }
    students.sort((first, second) => first.regNumber.localeCompare(second.regNumber, "en", { numeric: true }));
    const all: AllRecords = { classes, students };
    return succeed(all);
  });

  handleBridgeCall("records.student", async (cohortId: unknown, studentId: unknown) => {
    const loaded = await loadOneClass(cohortId);
    if (!loaded.ok) return loaded;
    const record = loaded.value.class.records.find((each) => each.studentId === studentId);
    if (!record) return fail("no-such-student");

    const labels = new Map([[record.studentId, `${record.regNumber} ${record.name}`]]);
    const history = await loadHistory({ kind: "class", cohortId: record.cohortId, studentId: record.studentId }, labels);
    if (!history.ok) return history;

    const semestersWithout = findSemestersWithout(loaded.value.row, loaded.value.currentSession, record);

    const page: StudentPage = { record, history: history.value, semestersWithout };
    return succeed(page);
  });

  handleBridgeCall("records.editStudent", async (cohortId: unknown, studentId: unknown, name: unknown, email: unknown, reason: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    if (!checkReason(reason)) return fail("reason-needed");
    if (!isText(name, 200) || !isText(email, 320)) return fail("invalid-request");
    const cleanName = name.replace(/\s+/g, " ").trim();
    if (cleanName === "" || cleanName.length > 120) return fail("invalid-name");
    const cleanEmail = email.trim() === "" ? null : cleanEmailAddress(email);
    if (email.trim() !== "" && !cleanEmail) return fail("invalid-email");

    const loaded = await loadOneClass(cohortId);
    if (!loaded.ok) return loaded;
    const saved = typeof studentId === "string" ? loaded.value.class.students.get(studentId) : undefined;
    if (!saved) return fail("no-such-student");
    const before: StudentDetails = { regNumber: saved.regNumber, name: saved.name, email: saved.email };
    const after: StudentDetails = { ...before, name: cleanName, email: cleanEmail };
    if (before.name === after.name && before.email === after.email) return fail("nothing-changed");

    const reply = await callApi("saveClassListChanges", {
      cohortId: loaded.value.row.id,
      added: [],
      changed: [{ studentId: saved.id, encryptedDetails: encryptStudentDetails(unlocked.locker, saved.id, after), expectedUpdatedAt: saved.updatedAt }],
      removed: [],
      audit: [encryptAuditEntry(unlocked.locker, saved.id, "student-changed", { source: "hand", reason: reason.trim(), before, after })],
    });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("records.saveSemester", async (cohortId: unknown, studentId: unknown, edit: unknown, reason: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    if (!checkReason(reason)) return fail("reason-needed");
    const typed = readSemesterEdit(edit);
    if (!typed.ok) return typed;

    const loaded = await loadOneClass(cohortId);
    if (!loaded.ok) return loaded;
    const { row, currentSession, class: classRecords } = loaded.value;
    const student = typeof studentId === "string" ? classRecords.students.get(studentId) : undefined;
    if (!student) return fail("no-such-student");

    // the level comes from the class, so only sessions it studied in work
    const sessionName = currentSession ? readSessionName(currentSession) : null;
    const studied = row.entrySession && sessionName ? sessionsStudied(row.entrySession, sessionName) : [];
    const level = studied.find((each) => each.session === typed.value.session)?.level;
    if (!level) return fail("session-not-studied");
    const session = typed.value.session;
    const result: SemesterResult = { ...typed.value, level };

    const saved = classRecords.results.get(student.id)?.get(`${result.session}|${result.semester}`);
    if (saved && differencesBetween(saved.result, result).length === 0) return fail("nothing-changed");

    // course codes typed for the first time join the course list
    const courses = await loadCourses();
    if (!courses.ok) return courses;
    const newCourses = result.courses
      .filter((course) => !courses.value.has(course.code))
      .map((course) =>
        encryptCourse(unlocked.departmentKey, unlocked.locker, { code: course.code, firstSeenSession: result.session, firstSeenLevel: level, titles: [] }),
      );

    const recordId = saved?.recordId ?? randomUUID();
    const encryptedResult = encryptResult(unlocked.locker, recordId, result);
    const auditDetails = { source: "hand" as const, reason: reason.trim(), before: saved?.result ?? null, after: result };
    const reply = await callApi("saveSemesterResults", {
      cohortId: row.id,
      semesterLookup: semesterLookup(unlocked.departmentKey, session, result.semester),
      added: saved ? [] : [{ recordId, studentId: student.id, encryptedResult }],
      changed: saved ? [{ recordId, studentId: student.id, encryptedResult, expectedUpdatedAt: saved.updatedAt }] : [],
      courses: newCourses,
      encryptedLayout: null,
      audit: [encryptAuditEntry(unlocked.locker, student.id, saved ? "results-changed" : "results-added", auditDetails)],
    });
    return reply.ok ? succeed(true) : reply;
  });

  // the table comes from the screens as text, and every cell is written as
  // text, so reg numbers and gpa values stay exactly as shown
  handleBridgeCall("records.exportTable", async (suggestedName: unknown, headings: unknown, rows: unknown) => {
    const isTextList = (value: unknown): value is string[] => Array.isArray(value) && value.every((cell) => typeof cell === "string");
    if (!isText(suggestedName, 100) || !isTextList(headings) || !Array.isArray(rows) || rows.length > mostExportRows || !rows.every(isTextList)) {
      return fail("invalid-request");
    }
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    const options: Electron.SaveDialogOptions = {
      title: "Save the table",
      defaultPath: `${suggestedName.replace(/[\\/:*?"<>|]/g, "-")}.xlsx`,
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    };
    const picked = window ? await dialog.showSaveDialog(window, options) : await dialog.showSaveDialog(options);
    if (picked.canceled || !picked.filePath) return succeed(false);
    const sheet = [headings.map((value) => ({ value, fontWeight: "bold" as const })), ...rows.map((row) => row.map((value) => ({ value, type: String })))];
    await writeXlsxFile(sheet, { stickyRowsCount: 1 }).toFile(picked.filePath);
    return succeed(true);
  });
}
