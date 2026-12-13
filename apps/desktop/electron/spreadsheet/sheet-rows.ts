import { cleanRegNumber, readSessionName } from "@sentportal/shared";

// a spreadsheet's first sheet as plain text: one array per row, one string
// per cell. empty cells are "". every reader (xlsx, csv) produces this, so
// the rest of the import never cares which kind of file it came from.
export type SheetRows = readonly (readonly string[])[];

// the text in one row's cell, or "" past the end of the row
export function cellAt(row: readonly string[] | undefined, column: number): string {
  return row?.[column]?.trim() ?? "";
}

// true if every cell in the row is empty
export function isBlankRow(row: readonly string[]): boolean {
  return row.every((cell) => cell.trim() === "");
}

// the spreadsheet name of a column: 0 is "A", 26 is "AA"
export function columnLetter(column: number): string {
  let letters = "";
  for (let rest = column + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
  }
  return letters;
}

// true if a cell could be a student's reg number. decimals like 3.4545 and
// sessions like 2022/2023 pass the reg number rules, so they are ruled out
// here: no reg number looks like either.
export function looksLikeRegNumber(cell: string): boolean {
  return cleanRegNumber(cell).ok && !/^\d*\.\d+$/.test(cell.trim()) && readSessionName(cell) === null;
}
