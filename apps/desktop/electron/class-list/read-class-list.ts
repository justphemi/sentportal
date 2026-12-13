import { cleanEmailAddress, cleanRegNumber, type RegNumber } from "@sentportal/shared";
import type { ClassListColumns } from "./class-list-columns";
import { cellAt, isBlankRow, type SheetRows } from "../spreadsheet/sheet-rows";

// one student as the class list has them. row is the spreadsheet's own
// row number (1 is the top row), so the advisor can find it in excel.
export type ListedStudent = {
  readonly row: number;
  readonly regNumber: RegNumber;
  readonly name: string;
  readonly email: string | null;
  // the row had something in the email column that isn't an email. the
  // student is still read, but their saved email is left as it is.
  readonly emailWasUnreadable: boolean;
};

// a row that couldn't be used as it is. "bad-email" still saves the
// student, without the email; every other problem skips the row.
export type ListProblem =
  | { readonly row: number; readonly kind: "no-reg-number"; readonly text: string }
  | { readonly row: number; readonly kind: "bad-reg-number"; readonly text: string }
  | { readonly row: number; readonly kind: "excel-rounded-reg-number"; readonly text: string }
  | { readonly row: number; readonly kind: "no-name"; readonly text: string }
  | { readonly row: number; readonly kind: "bad-email"; readonly text: string }
  | { readonly row: number; readonly kind: "repeated-reg-number"; readonly text: string; readonly firstRow: number };

export type ReadClassList = {
  readonly students: readonly ListedStudent[];
  readonly problems: readonly ListProblem[];
  readonly blankRows: number;
};

// names are kept as written; only extra spaces are removed
function cleanName(parts: readonly string[]): string {
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 120);
}

// reads every student from the rows below the titles
export function readClassList(rows: SheetRows, columns: ClassListColumns): ReadClassList {
  const students: ListedStudent[] = [];
  const problems: ListProblem[] = [];
  const firstRowOf = new Map<RegNumber, number>();
  let blankRows = 0;

  rows.forEach((cells, index) => {
    if (columns.headerRow !== null && index <= columns.headerRow) {
      return;
    }
    const row = index + 1;
    if (isBlankRow(cells)) {
      blankRows += 1;
      return;
    }

    const regText = cellAt(cells, columns.regNumber);
    const name = cleanName(columns.nameParts.map((column) => cellAt(cells, column)));

    const regNumber = cleanRegNumber(regText);
    if (!regNumber.ok) {
      const kind =
        regNumber.reason === "empty" ? "no-reg-number" : regNumber.reason === "scientific-notation" ? "excel-rounded-reg-number" : "bad-reg-number";
      problems.push({ row, kind, text: regText || name });
      return;
    }
    if (name === "") {
      problems.push({ row, kind: "no-name", text: regNumber.value });
      return;
    }
    const firstRow = firstRowOf.get(regNumber.value);
    if (firstRow !== undefined) {
      problems.push({ row, kind: "repeated-reg-number", text: regNumber.value, firstRow });
      return;
    }
    firstRowOf.set(regNumber.value, row);

    let email: string | null = null;
    const emailText = columns.email === null ? "" : cellAt(cells, columns.email);
    if (emailText !== "") {
      email = cleanEmailAddress(emailText);
      if (!email) {
        problems.push({ row, kind: "bad-email", text: emailText });
      }
    }
    students.push({ row, regNumber: regNumber.value, name, email, emailWasUnreadable: emailText !== "" && email === null });
  });

  return { students, problems, blankRows };
}
