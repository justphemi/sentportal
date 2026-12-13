import { cleanRegNumber, readGpa, readGrade, type CourseResult, type RegNumber } from "@sentportal/shared";
import { cellAt, isBlankRow, type SheetRows } from "../spreadsheet/sheet-rows";
import type { ResultSheetLayout } from "./result-sheet-layout";

// one student's row as the sheet has it. row is excel's own row number.
export type SheetStudent = {
  readonly row: number;
  readonly regNumber: RegNumber;
  readonly name: string;
  readonly previousGpa: string | null;
  readonly gpa: string | null;
  readonly cgpa: string | null;
  // only the courses the student has a grade for, in the sheet's order
  readonly courses: CourseResult[];
};

// a row that couldn't be used. every problem skips the whole row, so a
// student is never saved with part of their results.
export type SheetProblem =
  | { readonly row: number; readonly kind: "bad-reg-number"; readonly text: string }
  | { readonly row: number; readonly kind: "excel-rounded-reg-number"; readonly text: string }
  | { readonly row: number; readonly kind: "no-reg-number"; readonly text: string }
  | { readonly row: number; readonly kind: "repeated-reg-number"; readonly text: string; readonly firstRow: number }
  | { readonly row: number; readonly kind: "bad-grade"; readonly text: string; readonly course: string; readonly value: string }
  | { readonly row: number; readonly kind: "bad-gpa"; readonly text: string; readonly field: "previous GPA" | "GPA" | "CGPA"; readonly value: string }
  | { readonly row: number; readonly kind: "no-results"; readonly text: string };

export type ReadResultSheet = {
  readonly students: readonly SheetStudent[];
  readonly problems: readonly SheetProblem[];
};

// reads every student row below the titles. rows with no reg number and no
// grades (blank rows, totals, signature lines at the bottom) are passed over.
export function readResultSheet(rows: SheetRows, layout: ResultSheetLayout): ReadResultSheet {
  const students: SheetStudent[] = [];
  const problems: SheetProblem[] = [];
  const firstRowOf = new Map<RegNumber, number>();

  rows.forEach((cells, index) => {
    if (index < layout.firstDataRow || isBlankRow(cells)) {
      return;
    }
    const row = index + 1;
    const regText = cellAt(cells, layout.regNumber);
    const name = layout.name === null ? "" : cellAt(cells, layout.name).replace(/\s+/g, " ").trim();
    const hasGrades = layout.courses.some((course) => cellAt(cells, course.column) !== "");

    const regNumber = cleanRegNumber(regText);
    if (!regNumber.ok) {
      // a footer line, not a student
      if (!hasGrades) return;
      const kind = regNumber.reason === "empty" ? "no-reg-number" : regNumber.reason === "scientific-notation" ? "excel-rounded-reg-number" : "bad-reg-number";
      problems.push({ row, kind, text: regText || name });
      return;
    }
    const label = regNumber.value;

    const firstRow = firstRowOf.get(regNumber.value);
    if (firstRow !== undefined) {
      problems.push({ row, kind: "repeated-reg-number", text: label, firstRow });
      return;
    }
    firstRowOf.set(regNumber.value, row);

    const courses: CourseResult[] = [];
    for (const course of layout.courses) {
      const value = cellAt(cells, course.column);
      if (value === "") continue;
      const grade = readGrade(value);
      if (!grade) {
        problems.push({ row, kind: "bad-grade", text: label, course: course.code, value: value.slice(0, 40) });
        return;
      }
      courses.push({ code: course.code, grade });
    }

    const gpaFields = [
      { column: layout.previousGpa, field: "previous GPA" },
      { column: layout.gpa, field: "GPA" },
      { column: layout.cgpa, field: "CGPA" },
    ] as const;
    const values: (string | null)[] = [];
    for (const { column, field } of gpaFields) {
      const value = column === null ? "" : cellAt(cells, column);
      const read = readGpa(value, layout.decimalPlaces);
      if (!read.ok) {
        problems.push({ row, kind: "bad-gpa", text: label, field, value: value.slice(0, 40) });
        return;
      }
      values.push(read.value);
    }

    if (courses.length === 0) {
      problems.push({ row, kind: "no-results", text: label });
      return;
    }
    const [previousGpa = null, gpa = null, cgpa = null] = values;
    students.push({ row, regNumber: regNumber.value, name, previousGpa, gpa, cgpa, courses });
  });

  return { students, problems };
}
