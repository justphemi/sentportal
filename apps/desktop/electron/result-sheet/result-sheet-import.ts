import { randomUUID } from "node:crypto";
import type { Semester, SessionName } from "@sentportal/shared";
import type { SheetRows } from "../spreadsheet/sheet-rows";
import type { ComparedResults } from "./compare-results";
import type { ResultSheetLayout } from "./result-sheet-layout";

// the result sheet being imported, kept in the main process's memory only.
// the file's rows never go to the screens or the server; the screens get a
// summary, and the server gets only the encrypted results the advisor
// ticks. there is one import at a time; choosing a new file replaces it,
// and saving or logging out forgets it.

export type OpenedSheet = {
  readonly fileId: string;
  readonly fileName: string;
  readonly sheetName: string;
  readonly rows: SheetRows;
  readonly cohortId: string;
  readonly session: SessionName;
  readonly semester: Semester;
  readonly level: number;
};

export type PreparedResults = {
  readonly previewId: string;
  readonly sheet: OpenedSheet;
  readonly layout: ResultSheetLayout;
  // by the key the screens use for each line: "add:<studentId>" or "change:<recordId>"
  readonly added: ReadonlyMap<string, ComparedResults["added"][number]>;
  readonly changed: ReadonlyMap<string, ComparedResults["changed"][number]>;
};

let openedSheet: OpenedSheet | null = null;
let preparedResults: PreparedResults | null = null;

export function rememberOpenedSheet(sheet: Omit<OpenedSheet, "fileId">): OpenedSheet {
  openedSheet = { ...sheet, fileId: randomUUID() };
  preparedResults = null;
  return openedSheet;
}

export function currentOpenedSheet(): OpenedSheet | null {
  return openedSheet;
}

export function rememberPreparedResults(prepared: Omit<PreparedResults, "previewId">): PreparedResults {
  preparedResults = { ...prepared, previewId: randomUUID() };
  return preparedResults;
}

export function currentPreparedResults(): PreparedResults | null {
  return preparedResults;
}

export function forgetResultImport(): void {
  openedSheet = null;
  preparedResults = null;
}
