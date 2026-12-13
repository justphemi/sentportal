import { basename } from "node:path";
import { fail, succeed, type Result } from "@sentportal/shared";
import { BrowserWindow, dialog } from "electron";
import type { ClassListPreview, ClassListProblem, ColumnChoice, FileColumn, OpenedClassList, StudentRow } from "../bridge/bridge-types";
import { detectClassListColumns, type ClassListColumns } from "../class-list/class-list-columns";
import {
  currentOpenedFile,
  currentPreview,
  detailsAfter,
  detailsBefore,
  forgetImport,
  rememberOpenedFile,
  rememberPreview,
  type PendingChange,
} from "../class-list/class-list-import";
import { compareClassLists, type SavedStudent } from "../class-list/compare-class-lists";
import { readClassList } from "../class-list/read-class-list";
import { readSpreadsheetFile } from "../spreadsheet/read-spreadsheet-file";
import { cellAt, columnLetter, isBlankRow, type SheetRows } from "../spreadsheet/sheet-rows";
import {
  encryptAuditEntry,
  encryptNewStudent,
  encryptStudentDetails,
  readStoredStudent,
  regNumberLookup,
} from "../class-list/student-encryption";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// a reason is one or two sentences; this is generous
const longestReason = 500;

// every student in a class, decrypted here
async function loadSavedStudents(cohortId: string): Promise<Result<SavedStudent[], string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) {
    return fail("not-unlocked");
  }
  const reply = await callApi("listStudents", { cohortId });
  if (!reply.ok) {
    return reply;
  }
  const students: SavedStudent[] = [];
  for (const stored of reply.value.students) {
    const student = readStoredStudent(unlocked.locker, stored);
    // a student we can't read must not be silently treated as missing
    if (!student) {
      return fail("unreadable-student");
    }
    students.push(student);
  }
  return succeed(students);
}

// the columns of the file, labelled with their titles if the file has them
function describeColumns(rows: SheetRows, headerRow: number | null): FileColumn[] {
  const width = Math.max(0, ...rows.map((row) => row.length));
  const firstDataRow = rows.find((row, index) => (headerRow === null || index > headerRow) && !isBlankRow(row));
  return Array.from({ length: width }, (_, index) => {
    const title = headerRow === null ? "" : cellAt(rows[headerRow], index);
    return {
      index,
      label: title ? `${columnLetter(index)}: ${title}` : columnLetter(index),
      sample: cellAt(firstDataRow, index).slice(0, 60),
    };
  });
}

// checks the column choice from the screens against the opened file
function checkColumns(value: unknown, rows: SheetRows): ClassListColumns | null {
  if (typeof value !== "object" || value === null) return null;
  const choice = value as Partial<ColumnChoice>;
  const width = Math.max(0, ...rows.map((row) => row.length));
  const isColumn = (column: unknown): column is number => typeof column === "number" && Number.isInteger(column) && column >= 0 && column < width;
  const nameParts = Array.isArray(choice.nameParts) ? choice.nameParts : [];
  const headerRow = choice.headerRow;

  if (!isColumn(choice.regNumber) || nameParts.length === 0 || nameParts.length > 3 || !nameParts.every(isColumn)) return null;
  if (choice.email !== null && !isColumn(choice.email)) return null;
  if (headerRow !== null && !(typeof headerRow === "number" && Number.isInteger(headerRow) && headerRow >= 0 && headerRow < rows.length)) return null;
  return { headerRow: headerRow ?? null, regNumber: choice.regNumber, nameParts, email: choice.email ?? null };
}

// the class list upload: choose a file, check its columns, see what would
// change, and save the lines the advisor ticks
export function registerClassListHandlers(): void {
  handleBridgeCall("classList.students", async (cohortId: unknown) => {
    if (!isText(cohortId, 100)) {
      return fail("class-not-found");
    }
    const saved = await loadSavedStudents(cohortId);
    if (!saved.ok) {
      return saved;
    }
    const rows = saved.value
      .map((student): StudentRow => ({ id: student.id, regNumber: student.regNumber, name: student.name, email: student.email }))
      .sort((first, second) => first.regNumber.localeCompare(second.regNumber, "en", { numeric: true }));
    return succeed(rows);
  });

  handleBridgeCall("classList.chooseFile", async () => {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    const options: Electron.OpenDialogOptions = {
      title: "Choose the class list",
      properties: ["openFile"],
      filters: [{ name: "Spreadsheets", extensions: ["xlsx", "csv", "xls"] }],
    };
    const picked = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);
    const path = picked.filePaths[0];
    if (picked.canceled || !path) {
      return succeed(null);
    }

    const read = await readSpreadsheetFile(path);
    if (!read.ok) {
      return read;
    }
    const file = rememberOpenedFile({ fileName: basename(path), sheetName: read.value.sheetName, rows: read.value.rows });
    const detected = detectClassListColumns(file.rows);
    const opened: OpenedClassList = {
      fileName: file.fileName,
      sheetName: file.sheetName,
      columns: describeColumns(file.rows, detected?.headerRow ?? null),
      detected,
      rowCount: file.rows.length,
    };
    return succeed(opened);
  });

  handleBridgeCall("classList.preview", async (cohortId: unknown, columnChoice: unknown) => {
    const unlocked = heldDepartmentKey();
    const file = currentOpenedFile();
    if (!unlocked) return fail("not-unlocked");
    if (!file) return fail("no-file-open");
    if (!isText(cohortId, 100)) return fail("class-not-found");
    const columns = checkColumns(columnChoice, file.rows);
    if (!columns) return fail("invalid-columns");
    if (columns.nameParts.includes(columns.regNumber) || columns.email === columns.regNumber) return fail("same-column-twice");

    const list = readClassList(file.rows, columns);
    const saved = await loadSavedStudents(cohortId);
    if (!saved.ok) return saved;

    // a reg number already in another class can't be added here
    const lookups = new Map(list.students.map((student) => [regNumberLookup(unlocked.departmentKey, student.regNumber), student]));
    const elsewhere = await callApi("findRegNumbersElsewhere", { cohortId, regNumberLookups: [...lookups.keys()] });
    if (!elsewhere.ok) return elsewhere;
    const takenElsewhere = new Set(elsewhere.value.elsewhere.map((lookup) => lookups.get(lookup)?.regNumber));
    const usable = list.students.filter((student) => !takenElsewhere.has(student.regNumber));

    const comparison = compareClassLists(saved.value, usable, columns.email !== null);
    const changes = new Map<string, PendingChange>();
    comparison.added.forEach((student) => changes.set(`add:${student.regNumber}`, { kind: "add", student }));
    comparison.changed.forEach((change) => changes.set(`change:${change.saved.id}`, { kind: "change", change }));
    comparison.missing.forEach((student) => changes.set(`remove:${student.id}`, { kind: "remove", student }));
    const prepared = rememberPreview({ cohortId, columns, changes });

    const problems: ClassListProblem[] = [
      ...list.problems,
      ...list.students
        .filter((student) => takenElsewhere.has(student.regNumber))
        .map((student): ClassListProblem => ({ row: student.row, kind: "in-another-class", text: student.regNumber })),
    ].sort((first, second) => first.row - second.row);

    const preview: ClassListPreview = {
      previewId: prepared.previewId,
      problems,
      blankRows: list.blankRows,
      added: comparison.added.map((student) => ({
        key: `add:${student.regNumber}`,
        row: student.row,
        regNumber: student.regNumber,
        name: student.name,
        email: student.email,
      })),
      changed: comparison.changed.map((change) => ({
        key: `change:${change.saved.id}`,
        regNumber: change.saved.regNumber,
        name: change.name,
        email: change.email,
      })),
      missing: comparison.missing.map((student) => ({ key: `remove:${student.id}`, regNumber: student.regNumber, name: student.name })),
      unchanged: comparison.unchanged,
    };
    return succeed(preview);
  });

  // encrypts each ticked change with its audit entry and saves them in one go
  handleBridgeCall("classList.save", async (previewId: unknown, keys: unknown, reason: unknown) => {
    const unlocked = heldDepartmentKey();
    const preview = currentPreview();
    if (!unlocked) return fail("not-unlocked");
    if (!preview || preview.previewId !== previewId) return fail("preview-out-of-date");
    if (!isText(reason, longestReason) || reason.trim() === "") return fail("reason-needed");
    if (!Array.isArray(keys) || !keys.every((key) => isText(key, 200))) return fail("invalid-request");

    const ticked = keys.map((key) => preview.changes.get(key)).filter((change): change is PendingChange => change !== undefined);
    if (ticked.length === 0) return fail("nothing-ticked");

    const added = [];
    const changed = [];
    const removed = [];
    const audit = [];
    for (const change of ticked) {
      const before = detailsBefore(change);
      const after = detailsAfter(change);
      const auditDetails = { source: "upload" as const, reason: reason.trim(), before, after };
      if (change.kind === "add" && after) {
        const student = encryptNewStudent(unlocked.departmentKey, unlocked.locker, after);
        added.push(student);
        audit.push(encryptAuditEntry(unlocked.locker, student.studentId, "student-added", auditDetails));
      } else if (change.kind === "change" && after) {
        const { saved } = change.change;
        changed.push({
          studentId: saved.id,
          encryptedDetails: encryptStudentDetails(unlocked.locker, saved.id, after),
          expectedUpdatedAt: saved.updatedAt,
        });
        audit.push(encryptAuditEntry(unlocked.locker, saved.id, "student-changed", auditDetails));
      } else if (change.kind === "remove") {
        removed.push({ studentId: change.student.id, expectedUpdatedAt: change.student.updatedAt });
        audit.push(encryptAuditEntry(unlocked.locker, change.student.id, "student-removed", auditDetails));
      }
    }

    const reply = await callApi("saveClassListChanges", { cohortId: preview.cohortId, added, changed, removed, audit });
    if (!reply.ok) {
      return reply;
    }
    forgetImport();
    return succeed(reply.value);
  });

  handleBridgeCall("classList.cancel", async () => {
    forgetImport();
    return succeed(true);
  });
}
