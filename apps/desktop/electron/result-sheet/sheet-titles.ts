import { cellAt, isBlankRow, type SheetRows } from "../spreadsheet/sheet-rows";

// how many title rows above the first student are read. sheets sometimes
// split a title over two rows (a merged "GPA" cell above "PREV" and "CUM").
const mostTitleRows = 3;

// the title rows: the non-blank rows directly above the first student,
// at most three
export function titleRowsAbove(rows: SheetRows, firstDataRow: number): number[] {
  const titleRows: number[] = [];
  for (let index = firstDataRow - 1; index >= 0 && titleRows.length < mostTitleRows; index -= 1) {
    const row = rows[index];
    if (!row || isBlankRow(row)) break;
    titleRows.unshift(index);
  }
  return titleRows;
}

// each column's title, joining the title rows from top to bottom.
// a merged cell's text is only in its first column, so the others just get
// the rows below it.
export function columnTitles(rows: SheetRows, firstDataRow: number): string[] {
  const titleRows = titleRowsAbove(rows, firstDataRow);
  const width = Math.max(0, ...rows.map((row) => row.length));
  return Array.from({ length: width }, (_, column) =>
    titleRows
      .map((rowIndex) => cellAt(rows[rowIndex], column))
      .filter((text) => text !== "")
      .join(" "),
  );
}

// a title reduced to lowercase letters and digits, so "Prev. GPA" and
// "PREV GPA" compare equal
export function simplifyTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]/g, "");
}
