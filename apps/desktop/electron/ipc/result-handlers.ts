import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import {
  courseTitleFor,
  fail,
  readCourseCode,
  readSessionName,
  semesterSchema,
  sessionsStudied,
  succeed,
  type CourseCode,
  type Result,
  type Semester,
  type SessionName,
} from "@sentportal/shared";
import { BrowserWindow, dialog } from "electron";
import type { FileColumn, LayoutChoice, OpenedResultSheet, ResultProblem, ResultsPreview, SavedResults } from "../bridge/bridge-types";
import { encryptAuditEntry, readStoredStudent } from "../class-list/student-encryption";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { compareResults, type ClassStudent } from "../result-sheet/compare-results";
import { detectResultSheetLayout, rowsSafeForAi } from "../result-sheet/detect-result-sheet-layout";
import { layoutFromAi } from "../result-sheet/layout-from-ai";
import { readResultSheet } from "../result-sheet/read-result-sheet";
import { rememberLayout } from "../result-sheet/remembered-layout";
import { encryptCourse, encryptLayout, encryptResult, readLayout, readStoredResult, semesterLookup } from "../result-sheet/result-encryption";
import type { RememberedLayout, ResultSheetLayout } from "../result-sheet/result-sheet-layout";
import {
  currentOpenedSheet,
  currentPreparedResults,
  forgetResultImport,
  rememberOpenedSheet,
  rememberPreparedResults,
} from "../result-sheet/result-sheet-import";
import { columnTitles } from "../result-sheet/sheet-titles";
import { titleRowsText } from "../result-sheet/title-rows-text";
import { readSpreadsheetFile } from "../spreadsheet/read-spreadsheet-file";
import { cellAt, columnLetter, type SheetRows } from "../spreadsheet/sheet-rows";
import { handleBridgeCall, isText } from "./handle-bridge-call";
import { loadOverview } from "./load-classes-overview";
import { loadCourses } from "../records/load-courses";

// a reason is one or two sentences; this is generous
const longestReason = 500;
// gpa values are never shown with more decimal places than this
const mostDecimalPlaces = 4;

type ChosenSemester = { cohortId: string; session: SessionName; semester: Semester; level: number };

// checks the semester the screens chose: a class this person can see, and
// a session that class has studied in
async function resolveSemester(value: unknown): Promise<Result<ChosenSemester, string>> {
  if (typeof value !== "object" || value === null) return fail("invalid-request");
  const choice = value as Record<string, unknown>;
  const session = typeof choice.session === "string" ? readSessionName(choice.session) : null;
  const semester = semesterSchema.safeParse(choice.semester);
  if (!isText(choice.cohortId, 100) || !session || !semester.success) return fail("invalid-request");

  const overview = await loadOverview();
  if (!overview.ok) return overview;
  const cohort = overview.value.classes.find((row) => row.id === choice.cohortId);
  if (!cohort?.entrySession) return fail("class-not-found");
  if (!overview.value.currentSession) return fail("session-not-set");
  const studied = sessionsStudied(cohort.entrySession, overview.value.currentSession).find((each) => each.session === session);
  if (!studied) return fail("session-not-studied");
  return succeed({ cohortId: cohort.id, session, semester: semester.data, level: studied.level });
}

// the class list with each student's saved results for the semester, and
// the class's remembered layout, all decrypted here
async function loadClassResults(chosen: ChosenSemester): Promise<Result<{ students: ClassStudent[]; layout: RememberedLayout | null }, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  const lookup = semesterLookup(unlocked.departmentKey, chosen.session, chosen.semester);
  const [studentsReply, resultsReply] = await Promise.all([
    callApi("listStudents", { cohortId: chosen.cohortId }),
    callApi("listSemesterResults", { cohortId: chosen.cohortId, semesterLookup: lookup }),
  ]);
  if (!studentsReply.ok) return studentsReply;
  if (!resultsReply.ok) return resultsReply;

  const records = new Map<string, NonNullable<ReturnType<typeof readStoredResult>>>();
  for (const stored of resultsReply.value.records) {
    const record = readStoredResult(unlocked.locker, stored);
    // a record we can't read must not be treated as missing and overwritten
    if (!record) return fail("unreadable-result");
    records.set(record.studentId, record);
  }
  const students: ClassStudent[] = [];
  for (const stored of studentsReply.value.students) {
    const student = readStoredStudent(unlocked.locker, stored);
    if (!student) return fail("unreadable-student");
    students.push({ studentId: student.id, regNumber: student.regNumber, name: student.name, saved: records.get(student.id) ?? null });
  }
  return succeed({ students, layout: readLayout(unlocked.locker, chosen.cohortId, resultsReply.value.encryptedLayout) });
}

// the columns of the sheet, labelled with their titles and first value
function describeColumns(rows: SheetRows, firstDataRow: number): FileColumn[] {
  const titles = columnTitles(rows, firstDataRow);
  return titles.map((title, index) => ({
    index,
    label: title ? `${columnLetter(index)}: ${title}` : columnLetter(index),
    sample: cellAt(rows[firstDataRow], index).slice(0, 60),
  }));
}

// checks the layout from the screens against the opened sheet
function checkLayout(value: unknown, rows: SheetRows): ResultSheetLayout | null {
  if (typeof value !== "object" || value === null) return null;
  const choice = value as Partial<LayoutChoice>;
  const width = Math.max(0, ...rows.map((row) => row.length));
  const isColumn = (column: unknown): column is number => typeof column === "number" && Number.isInteger(column) && column >= 0 && column < width;
  const isColumnOrNone = (column: unknown): column is number | null => column === null || isColumn(column);
  const { firstDataRow, regNumber, name, previousGpa, gpa, cgpa, decimalPlaces } = choice;

  if (!(typeof firstDataRow === "number" && Number.isInteger(firstDataRow) && firstDataRow >= 0 && firstDataRow < rows.length)) return null;
  if (!isColumn(regNumber) || !isColumnOrNone(name) || !isColumnOrNone(previousGpa) || !isColumnOrNone(gpa) || !isColumnOrNone(cgpa)) return null;
  if (!(typeof decimalPlaces === "number" && Number.isInteger(decimalPlaces) && decimalPlaces >= 0 && decimalPlaces <= mostDecimalPlaces)) return null;
  if (!Array.isArray(choice.courses) || choice.courses.length > 200) return null;

  const courses: { column: number; code: CourseCode }[] = [];
  for (const course of choice.courses as unknown[]) {
    if (typeof course !== "object" || course === null) return null;
    const { column, code } = course as Record<string, unknown>;
    const courseCode = typeof code === "string" ? readCourseCode(code) : null;
    if (!isColumn(column) || !courseCode) return null;
    courses.push({ column, code: courseCode });
  }
  return { firstDataRow, regNumber, name: name ?? null, previousGpa: previousGpa ?? null, gpa: gpa ?? null, cgpa: cgpa ?? null, courses, decimalPlaces };
}

// a column used for two things, or a course listed twice, is a mistake
function usesAColumnTwice(layout: ResultSheetLayout): boolean {
  const columns = [layout.regNumber, layout.name, layout.previousGpa, layout.gpa, layout.cgpa, ...layout.courses.map((course) => course.column)].filter(
    (column): column is number => column !== null,
  );
  const codes = layout.courses.map((course) => course.code);
  return new Set(columns).size !== columns.length || new Set(codes).size !== codes.length;
}

// result sheets: choose a file, confirm its layout, see what would be added
// or changed, and save the lines the advisor ticks
export function registerResultHandlers(): void {
  handleBridgeCall("results.sessions", async (cohortId: unknown) => {
    const overview = await loadOverview();
    if (!overview.ok) return overview;
    const cohort = overview.value.classes.find((row) => row.id === cohortId);
    if (!cohort?.entrySession) return fail("class-not-found");
    if (!overview.value.currentSession) return fail("session-not-set");
    return succeed(sessionsStudied(cohort.entrySession, overview.value.currentSession));
  });

  handleBridgeCall("results.saved", async (choice: unknown) => {
    const chosen = await resolveSemester(choice);
    if (!chosen.ok) return chosen;
    const loaded = await loadClassResults(chosen.value);
    if (!loaded.ok) return loaded;

    const withResults = loaded.value.students
      .filter((student) => student.saved)
      .sort((first, second) => first.regNumber.localeCompare(second.regNumber, "en", { numeric: true }));
    // courses in the order the sheets listed them
    const courseCodes = [...new Set(withResults.flatMap((student) => student.saved?.result.courses.map((course) => course.code) ?? []))];
    const view: SavedResults = {
      courseCodes,
      rows: withResults.map((student) => {
        const result = student.saved?.result;
        const grades = new Map(result?.courses.map((course) => [course.code, course.grade]));
        return {
          regNumber: student.regNumber,
          name: student.name,
          grades: courseCodes.map((code) => grades.get(code) ?? null),
          previousGpa: result?.previousGpa ?? null,
          gpa: result?.gpa ?? null,
          cgpa: result?.cgpa ?? null,
        };
      }),
      withoutResults: loaded.value.students.length - withResults.length,
    };
    return succeed(view);
  });

  handleBridgeCall("results.chooseFile", async (choice: unknown) => {
    const chosen = await resolveSemester(choice);
    if (!chosen.ok) return chosen;
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    const options: Electron.OpenDialogOptions = {
      title: "Choose the result sheet",
      properties: ["openFile"],
      filters: [{ name: "Spreadsheets", extensions: ["xlsx", "csv", "xls"] }],
    };
    const picked = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);
    const path = picked.filePaths[0];
    if (picked.canceled || !path) {
      return succeed(null);
    }

    const read = await readSpreadsheetFile(path);
    if (!read.ok) return read;
    const loaded = await loadClassResults(chosen.value);
    if (!loaded.ok) return loaded;
    const detected = detectResultSheetLayout(read.value.rows, loaded.value.layout);
    if (!detected) return fail("no-reg-numbers-found");

    const sheet = rememberOpenedSheet({ fileName: basename(path), sheetName: read.value.sheetName, rows: read.value.rows, ...chosen.value });
    const opened: OpenedResultSheet = {
      fileName: sheet.fileName,
      sheetName: sheet.sheetName,
      columns: describeColumns(sheet.rows, detected.layout.firstDataRow),
      rowCount: sheet.rows.length,
      layout: detected.layout,
      isConfident: detected.isConfident,
    };
    return succeed(opened);
  });

  // only the rows above the first student go to the ai, through our api
  handleBridgeCall("results.askAi", async () => {
    const sheet = currentOpenedSheet();
    if (!sheet) return fail("no-file-open");
    const detected = detectResultSheetLayout(sheet.rows, null);
    if (!detected) return fail("no-reg-numbers-found");
    const titleRows = rowsSafeForAi(sheet.rows);
    if (titleRows.length === 0) return fail("no-titles-to-send");

    const answer = await callApi("findSheetLayoutWithAi", { titleRows: titleRowsText(titleRows).slice(0, 6000) });
    if (!answer.ok) return answer;
    const width = Math.max(0, ...sheet.rows.map((row) => row.length));
    return succeed(layoutFromAi(answer.value.columns, detected.layout, width));
  });

  handleBridgeCall("results.preview", async (layoutChoice: unknown) => {
    const sheet = currentOpenedSheet();
    if (!sheet) return fail("no-file-open");
    const layout = checkLayout(layoutChoice, sheet.rows);
    if (!layout) return fail("invalid-layout");
    if (usesAColumnTwice(layout)) return fail("same-column-twice");
    if (layout.courses.length === 0) return fail("no-courses-chosen");

    const read = readResultSheet(sheet.rows, layout);
    const [loaded, courses] = await Promise.all([loadClassResults(sheet), loadCourses()]);
    if (!loaded.ok) return loaded;
    if (!courses.ok) return courses;
    const compared = compareResults(loaded.value.students, read.students, {
      session: sheet.session,
      semester: sheet.semester,
      level: sheet.level,
    });

    const prepared = rememberPreparedResults({
      sheet,
      layout,
      added: new Map(compared.added.map((each) => [`add:${each.student.studentId}`, each])),
      changed: new Map(compared.changed.map((each) => [`change:${each.saved.recordId}`, each])),
    });
    const problems: ResultProblem[] = [
      ...read.problems,
      ...compared.notOnClassList.map((student): ResultProblem => ({ row: student.row, kind: "not-on-class-list", text: student.regNumber })),
    ].sort((first, second) => first.row - second.row);

    const preview: ResultsPreview = {
      previewId: prepared.previewId,
      problems,
      namesDiffer: compared.namesDiffer.map((each) => ({
        row: each.sheet.row,
        regNumber: each.sheet.regNumber,
        onSheet: each.sheet.name,
        onClassList: each.listedName,
      })),
      added: compared.added.map((each) => ({
        key: `add:${each.student.studentId}`,
        row: each.sheet.row,
        regNumber: each.student.regNumber,
        name: each.student.name,
        courses: each.result.courses.length,
        gpa: each.result.gpa,
        cgpa: each.result.cgpa,
      })),
      changed: compared.changed.map((each) => ({
        key: `change:${each.saved.recordId}`,
        regNumber: each.student.regNumber,
        name: each.student.name,
        differences: each.differences,
      })),
      unchanged: compared.unchanged,
      notInFile: compared.notInFile,
      courseCodes: layout.courses.map((course) => course.code),
      untitledCourses: layout.courses
        .map((course) => course.code)
        .filter((code) => {
          const course = courses.value.get(code);
          return !course || courseTitleFor(course.details, sheet.session) === null;
        }),
    };
    return succeed(preview);
  });

  // encrypts each ticked record with its audit entry, the sheet's course
  // codes and the confirmed layout, and saves them in one go
  handleBridgeCall("results.save", async (previewId: unknown, keys: unknown, reason: unknown) => {
    const unlocked = heldDepartmentKey();
    const prepared = currentPreparedResults();
    if (!unlocked) return fail("not-unlocked");
    if (!prepared || prepared.previewId !== previewId) return fail("preview-out-of-date");
    if (!isText(reason, longestReason) || reason.trim() === "") return fail("reason-needed");
    if (!Array.isArray(keys) || !keys.every((key) => isText(key, 200))) return fail("invalid-request");

    const added = [];
    const changed = [];
    const audit = [];
    for (const key of new Set(keys)) {
      const toAdd = prepared.added.get(key);
      const toChange = prepared.changed.get(key);
      if (toAdd) {
        const recordId = randomUUID();
        added.push({ recordId, studentId: toAdd.student.studentId, encryptedResult: encryptResult(unlocked.locker, recordId, toAdd.result) });
        audit.push(
          encryptAuditEntry(unlocked.locker, toAdd.student.studentId, "results-added", {
            source: "upload",
            reason: reason.trim(),
            before: null,
            after: toAdd.result,
          }),
        );
      } else if (toChange) {
        changed.push({
          recordId: toChange.saved.recordId,
          studentId: toChange.student.studentId,
          encryptedResult: encryptResult(unlocked.locker, toChange.saved.recordId, toChange.result),
          expectedUpdatedAt: toChange.saved.updatedAt,
        });
        audit.push(
          encryptAuditEntry(unlocked.locker, toChange.student.studentId, "results-changed", {
            source: "upload",
            reason: reason.trim(),
            before: toChange.saved.result,
            after: toChange.result,
          }),
        );
      }
    }
    if (added.length + changed.length === 0) return fail("nothing-ticked");

    const { sheet, layout } = prepared;
    const courses = [...new Set(layout.courses.map((course) => course.code))].map((code) =>
      encryptCourse(unlocked.departmentKey, unlocked.locker, { code, firstSeenSession: sheet.session, firstSeenLevel: sheet.level, titles: [] }),
    );
    const reply = await callApi("saveSemesterResults", {
      cohortId: sheet.cohortId,
      semesterLookup: semesterLookup(unlocked.departmentKey, sheet.session, sheet.semester),
      added,
      changed,
      courses,
      encryptedLayout: encryptLayout(unlocked.locker, sheet.cohortId, rememberLayout(sheet.rows, layout)),
      audit,
    });
    if (!reply.ok) return reply;
    forgetResultImport();
    return succeed({ ...reply.value, removed: 0 });
  });

  handleBridgeCall("results.cancel", async () => {
    forgetResultImport();
    return succeed(true);
  });
}
