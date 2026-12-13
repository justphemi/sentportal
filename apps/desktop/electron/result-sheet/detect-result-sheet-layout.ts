import { readCourseCode, readGrade } from "@sentportal/shared";
import { cellAt, isBlankRow, looksLikeRegNumber, type SheetRows } from "../spreadsheet/sheet-rows";
import { usualDecimalPlaces, type NamedRole, type RememberedLayout, type ResultSheetLayout } from "./result-sheet-layout";
import { columnTitles, simplifyTitle } from "./sheet-titles";

export type DetectedLayout = {
  readonly layout: ResultSheetLayout;
  // true when everything a transcript needs was found: reg numbers, at least
  // one course, the gpa and the cgpa. otherwise the advisor is offered the ai.
  readonly isConfident: boolean;
};

// what each kind of title looks like, once simplified ("Prev. GPA" becomes
// "prevgpa"). each pattern matches a whole title, so "cgpa" is never
// mistaken for "gpa".
const titleRules: readonly { readonly role: NamedRole; readonly pattern: RegExp }[] = [
  { role: "regNumber", pattern: /^(reg|regno|regnum|regnumber|registration|registrationno|registrationnumber|matric|matricno|matricnumber)$/ },
  { role: "cgpa", pattern: /^(cgpa|cgp|cumgpa|cumulativegpa|cumulativegradepointaverage|gpacum|gpacgpa)$/ },
  { role: "previousGpa", pattern: /^(prevgpa|previousgpa|pgpa|prevcgpa|previouscgpa|lastgpa|lastcgpa|gpaprev|gpaprevious|ocgpa|oldcgpa)$/ },
  { role: "gpa", pattern: /^(gpa|currentgpa|curgpa|presentgpa|gpacurrent|gpacur|semestergpa|sgpa)$/ },
  { role: "name", pattern: /^(name|names|fullname|fullnames|studentname|studentsname|nameofstudent|namesofstudents|surname)$/ },
];

// the column where most cells are reg numbers, and the first row with one.
// a result sheet always has a reg number in every student row.
function findRegNumberColumn(rows: SheetRows): { column: number; firstDataRow: number } | null {
  const width = Math.max(0, ...rows.map((row) => row.length));
  let best: { column: number; count: number } | null = null;
  for (let column = 0; column < width; column += 1) {
    const count = rows.filter((row) => looksLikeRegNumber(cellAt(row, column))).length;
    if (count > 0 && (!best || count > best.count)) best = { column, count };
  }
  if (!best) return null;
  const regColumn = best.column;
  const firstDataRow = rows.findIndex((row) => looksLikeRegNumber(cellAt(row, regColumn)));
  return { column: regColumn, firstDataRow };
}

// works out a sheet's layout from its titles, helped by the layout the
// advisor confirmed last time. returns null if it can't even find the reg
// numbers; then the advisor sets the layout by hand.
export function detectResultSheetLayout(rows: SheetRows, remembered: RememberedLayout | null): DetectedLayout | null {
  const regNumbers = findRegNumberColumn(rows);
  if (!regNumbers || regNumbers.firstDataRow < 0) {
    return null;
  }
  const rawTitles = columnTitles(rows, regNumbers.firstDataRow);
  const titles = rawTitles.map(simplifyTitle);

  // a remembered title wins, because the advisor confirmed it
  const columnFor = (role: NamedRole): number | null => {
    const rememberedTitle = remembered?.titles[role];
    if (rememberedTitle) {
      const index = titles.indexOf(simplifyTitle(rememberedTitle));
      if (index !== -1) return index;
    }
    const pattern = titleRules.find((rule) => rule.role === role)?.pattern;
    const index = pattern ? titles.findIndex((title) => pattern.test(title)) : -1;
    return index === -1 ? null : index;
  };

  const named = {
    name: columnFor("name"),
    previousGpa: columnFor("previousGpa"),
    gpa: columnFor("gpa"),
    cgpa: columnFor("cgpa"),
  };
  const usedColumns = new Set([regNumbers.column, ...Object.values(named)]);

  // a title that is a code, or one the advisor gave a code last time
  const courses = rawTitles.flatMap((title, column) => {
    if (usedColumns.has(column)) return [];
    const rememberedCode = remembered?.courseCodes[simplifyTitle(title)];
    const code = readCourseCode(title) ?? (rememberedCode ? readCourseCode(rememberedCode) : null);
    return code ? [{ column, code }] : [];
  });

  const layout: ResultSheetLayout = {
    firstDataRow: regNumbers.firstDataRow,
    regNumber: regNumbers.column,
    ...named,
    courses,
    decimalPlaces: remembered?.decimalPlaces ?? usualDecimalPlaces,
  };
  const isConfident = courses.length > 0 && layout.gpa !== null && layout.cgpa !== null;
  return { layout, isConfident };
}

// the rows that are safe to send to the ai: the rows above the first row
// that looks like a student's, at most ten, with their excel row numbers.
// a student row has a reg number or a grade in it, so no student's details
// are in these rows.
export function rowsSafeForAi(rows: SheetRows): { readonly rowNumber: number; readonly cells: readonly string[] }[] {
  const looksLikeStudent = (row: readonly string[]) => row.some((cell) => looksLikeRegNumber(cell) || readGrade(cell) !== null);
  const firstStudentLike = rows.findIndex(looksLikeStudent);
  const end = firstStudentLike === -1 ? 0 : firstStudentLike;
  return rows
    .slice(0, end)
    .map((cells, index) => ({ rowNumber: index + 1, cells }))
    .filter((row) => !isBlankRow(row.cells))
    .slice(-10);
}
