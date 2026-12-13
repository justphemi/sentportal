import type { CourseCode } from "@sentportal/shared";

// which column of a result sheet holds what. column numbers start at 0.
// everything not listed (serial numbers, remarks, units) is ignored.
export type ResultSheetLayout = {
  // the first row with a student in it; everything above is titles
  readonly firstDataRow: number;
  readonly regNumber: number;
  // only used to warn when the sheet's name differs from the class list
  readonly name: number | null;
  readonly previousGpa: number | null;
  readonly gpa: number | null;
  readonly cgpa: number | null;
  readonly courses: readonly { readonly column: number; readonly code: CourseCode }[];
  // how many decimal places the sheet shows gpa values with
  readonly decimalPlaces: number;
};

// the roles a column can have, other than a course
export type NamedRole = "regNumber" | "name" | "previousGpa" | "gpa" | "cgpa";

// what is remembered about a class's sheets after the advisor confirms a
// layout: the title of the column that held each role, the code given to
// each course column whose title isn't a code, and the decimal places
export type RememberedLayout = {
  readonly titles: Partial<Record<NamedRole, string>>;
  // simplified title to course code, e.g. "softwaretesting" to "SEN 302"
  readonly courseCodes: Readonly<Record<string, string>>;
  readonly decimalPlaces: number;
};

// gpa values are usually shown with two decimal places
export const usualDecimalPlaces = 2;
