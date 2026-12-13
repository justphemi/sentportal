import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";
import { fail, succeed, type Result } from "@sentportal/shared";
import readXlsxFile from "read-excel-file/node";
import { readCsv } from "./read-csv";
import { isBlankRow, type SheetRows } from "./sheet-rows";

// class lists and result sheets are a few hundred rows; anything this big
// isn't one, and refusing it early protects the app from a file built to
// exhaust memory
const largestFileInBytes = 10 * 1024 * 1024;

export type SpreadsheetProblem =
  | "file-too-big"
  // the old .xls format, from before excel 2007
  | "old-excel-file"
  | "not-a-spreadsheet"
  | "empty-file"
  | "unreadable-file";

export type ReadSpreadsheet = {
  readonly rows: SheetRows;
  // the sheet the rows came from, shown so the advisor can tell
  readonly sheetName: string;
};

// turns one cell from the xlsx reader into text. numbers arrive as the
// exact text excel saved (see parseNumber below), dates as dates.
function cellToText(value: string | boolean | Date | null): string {
  if (value === null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}

// reads the first sheet that has anything in it. the file is read here on
// this computer and is never uploaded or saved anywhere.
export async function readSpreadsheetFile(path: string): Promise<Result<ReadSpreadsheet, SpreadsheetProblem>> {
  const extension = extname(path).toLowerCase();
  if (extension === ".xls") {
    return fail("old-excel-file");
  }
  if (extension !== ".xlsx" && extension !== ".csv") {
    return fail("not-a-spreadsheet");
  }

  try {
    if ((await stat(path)).size > largestFileInBytes) {
      return fail("file-too-big");
    }

    if (extension === ".csv") {
      const rows = readCsv(await readFile(path, "utf8"));
      return rows.some((row) => !isBlankRow(row)) ? succeed({ rows, sheetName: "CSV" }) : fail("empty-file");
    }

    // parseNumber keeps numbers as excel saved them, so a reg number like
    // 20201234567 is never turned into 2.0201234567e10 or rounded
    const sheets = await readXlsxFile<string>(path, { parseNumber: (text) => text, trim: true });
    for (const sheet of sheets) {
      const rows = sheet.data.map((row) => row.map(cellToText));
      if (rows.some((row) => !isBlankRow(row))) {
        return succeed({ rows, sheetName: sheet.sheet });
      }
    }
    return fail("empty-file");
  } catch (error) {
    console.error("could not read spreadsheet:", error instanceof Error ? error.message : error);
    return fail("unreadable-file");
  }
}
