import { cleanRegNumber } from "@sentportal/shared";
import { cellAt, isBlankRow, type SheetRows } from "../spreadsheet/sheet-rows";

// which column holds what in a class list.
// a name may be in one column ("Full name") or split over up to three
// ("Surname", "First name", "Other names"); the parts are joined in order.
export type ClassListColumns = {
  // the row with the column titles, or null if the sheet has none
  readonly headerRow: number | null;
  readonly regNumber: number;
  readonly nameParts: readonly number[];
  readonly email: number | null;
};

// how many rows from the top we look for the titles in. lists often start
// with a few lines like the department's name and the session.
const rowsToSearchForTitles = 15;

// lowercase letters only, so "Reg. No." and "REG NO" read the same
function simplify(title: string): string {
  return title.toLowerCase().replace(/[^a-z]/g, "");
}

const titlePatterns = {
  regNumber: /^(reg|regno|regnum|regnumber|registration|registrationno|registrationnumber|matric|matricno|matricnumber)$/,
  fullName: /^(name|names|fullname|fullnames|studentname|studentsname|nameofstudent|namesofstudents|nameofstudents)$/,
  surname: /^(surname|lastname|familyname)$/,
  firstName: /^(firstname|givenname|forename)$/,
  otherNames: /^(othername|othernames|middlename|middlenames)$/,
  email: /^(email|emailaddress|mail|studentemail)$/,
};

type TitleKind = keyof typeof titlePatterns;

// a futo list can carry the portal's short "StudentId" next to the real
// "MATRIC NO.", so a title alone isn't trusted for the reg number: of the
// columns titled like one, the one with the most different reg numbers
// below it wins
function findRegNumberColumn(rows: SheetRows, titleRow: number): number | null {
  const titles = rows[titleRow] ?? [];
  const below = rows.slice(titleRow + 1);
  let bestColumn: number | null = null;
  let bestCount = -1;
  for (const [column, title] of titles.entries()) {
    if (!titlePatterns.regNumber.test(simplify(title))) continue;
    const count = new Set(below.map((row) => cellAt(row, column)).filter((value) => cleanRegNumber(value).ok)).size;
    if (count > bestCount) {
      bestColumn = column;
      bestCount = count;
    }
  }
  return bestColumn;
}

// the first column in a row whose title matches, or null
function findTitle(row: readonly string[], kind: TitleKind): number | null {
  const index = row.findIndex((cell) => titlePatterns[kind].test(simplify(cell)));
  return index === -1 ? null : index;
}

// works out the columns from the titles, if there's a row of titles
function columnsFromTitles(rows: SheetRows): ClassListColumns | null {
  for (let rowIndex = 0; rowIndex < Math.min(rows.length, rowsToSearchForTitles); rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    const regNumber = findRegNumberColumn(rows, rowIndex);
    if (regNumber === null) continue;

    const fullName = findTitle(row, "fullName");
    const nameParts =
      fullName !== null
        ? [fullName]
        : [findTitle(row, "surname"), findTitle(row, "firstName"), findTitle(row, "otherNames")].filter(
            (column): column is number => column !== null,
          );
    if (nameParts.length === 0) continue;

    return { headerRow: rowIndex, regNumber, nameParts, email: findTitle(row, "email") };
  }
  return null;
}

// with no titles, guess from the values: the column where most cells are
// reg numbers, and the column where most cells are words (the names)
function columnsFromValues(rows: SheetRows): ClassListColumns | null {
  const filled = rows.filter((row) => !isBlankRow(row));
  const width = Math.max(0, ...filled.map((row) => row.length));
  const share = (test: (cell: string) => boolean) =>
    Array.from({ length: width }, (_, column) => filled.filter((row) => test(cellAt(row, column))).length / filled.length);

  const regShares = share((cell) => cleanRegNumber(cell).ok);
  const nameShares = share((cell) => /^[\p{L}'.-]+(\s+[\p{L}'.-]+)+$/u.test(cell));
  const emailShares = share((cell) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cell));

  const best = (shares: number[]) => {
    const top = Math.max(0, ...shares);
    return top >= 0.6 ? shares.indexOf(top) : null;
  };
  const regNumber = best(regShares);
  const name = best(nameShares);
  if (regNumber === null || name === null || regNumber === name) {
    return null;
  }
  return { headerRow: null, regNumber, nameParts: [name], email: best(emailShares) };
}

// finds the columns of a class list. returns null if it can't tell, and
// the advisor then picks the columns themselves.
export function detectClassListColumns(rows: SheetRows): ClassListColumns | null {
  return columnsFromTitles(rows) ?? columnsFromValues(rows);
}
