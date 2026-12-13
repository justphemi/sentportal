import { columnLetter } from "../spreadsheet/sheet-rows";

// the title rows written out for the ai, one line per row:
// "Row 4: A=S/N | B=NAME | C=REG NO". empty cells are left out.
export function titleRowsText(rows: readonly { readonly rowNumber: number; readonly cells: readonly string[] }[]): string {
  return rows
    .map(({ rowNumber, cells }) => {
      const titled = cells.flatMap((cell, column) => (cell === "" ? [] : [`${columnLetter(column)}=${cell.replace(/\s+/g, " ").slice(0, 80)}`]));
      return `Row ${rowNumber}: ${titled.join(" | ")}`;
    })
    .join("\n");
}
